import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import { exportMyData } from "@/api/account";

/** Fetch the account export, save it in the app cache and open the share sheet. */
export async function downloadMyData(): Promise<"shared" | "saved"> {
  const data = await exportMyData();
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  const uri = `${FileSystem.cacheDirectory}vrc-rides-my-data.json`;
  await FileSystem.writeAsStringAsync(uri, text, { encoding: FileSystem.EncodingType.UTF8 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/json", dialogTitle: "Your VRC Rides data" });
    return "shared";
  }
  return "saved";
}
