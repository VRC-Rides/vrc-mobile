import { useEffect, useState } from "react";
import { Image, View } from "react-native";

import { fileHeaders } from "@/api/client";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  photos: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
  photo: { width: t.px(5), height: t.px(5), borderRadius: t.radius.sm, backgroundColor: palette.surfaceAlt },
}));

/** Private photos (pickup, return or claim): each is loaded with the signed-in token, never from a public address. */
export function PrivatePhotos({ urls, label }: { urls: string[]; label: string }): React.JSX.Element | null {
  const styles = useStyles();
  const [headers, setHeaders] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    let alive = true;
    void fileHeaders().then((h) => alive && setHeaders(h));
    return () => {
      alive = false;
    };
  }, []);
  if (!urls.length || !headers) return null;
  return (
    <View style={styles.photos}>
      {urls.map((uri, i) => (
        <Image key={uri} source={{ uri, headers }} style={styles.photo} accessibilityLabel={`${label} ${i + 1}`} />
      ))}
    </View>
  );
}
