/** Pick a photo (camera or library) or a document (PDF) and turn it into a multipart part. */
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";

export interface PickedFile {
  uri: string;
  name: string;
  type: string;
}

function nameFor(uri: string, fallback: string): string {
  const last = uri.split("/").pop();
  return last && last.includes(".") ? last : fallback;
}

export async function pickPhoto(source: "camera" | "library"): Promise<PickedFile | null> {
  const permission =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error("Permission was not granted. You can allow it in Settings.");
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.8 };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  return {
    uri: asset.uri,
    name: asset.fileName ?? nameFor(asset.uri, "photo.jpg"),
    type: asset.mimeType ?? "image/jpeg",
  };
}

/** PDF or image from Files. */
export async function pickDocument(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/pdf", "image/*"],
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  return { uri: asset.uri, name: asset.name, type: asset.mimeType ?? "application/pdf" };
}

/**
 * The file as a form part. The app's fetch (expo/fetch) cannot send React Native's {uri, name, type}
 * objects ("Unsupported FormDataPart implementation"); it sends parts that have bytes(), name and type.
 */
export function filePart(file: PickedFile): Blob {
  return { name: file.name, type: file.type, bytes: () => new File(file.uri).bytes() } as unknown as Blob;
}

export function appendFile(fd: FormData, field: string, file: PickedFile): void {
  fd.append(field, filePart(file));
}

export function buildForm(
  fields: Record<string, string | number | null | undefined>,
  files: Record<string, PickedFile | null | undefined> = {},
): FormData {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") fd.append(k, String(v));
  });
  Object.entries(files).forEach(([k, f]) => {
    if (f) appendFile(fd, k, f);
  });
  return fd;
}
