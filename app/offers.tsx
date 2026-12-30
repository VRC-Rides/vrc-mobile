import { useRouter } from "expo-router";
import { RefreshControl, ScrollView } from "react-native";

import { market, rows, type Offer } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { OfferCard, foldOffers } from "@/components/OfferCard";
import { Empty, Loading } from "@/components/UI";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  page: { backgroundColor: palette.bg },
  content: { paddingHorizontal: t.gutter, paddingVertical: t.spacing.md, gap: t.spacing.md, width: "100%", maxWidth: t.px(42), alignSelf: "center" },
}));

/** Offers I made on cars for sale. Offers received on my cars are under Selling > Offers. */
export default function OffersScreen(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { data, loading, error, reload } = useLoad<Offer[]>(async () => rows(await market.myOffers("buyer")));

  useReloadOnFocus(reload);
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
    >
      {loading && !data ? <Loading /> : null}
      {data ? foldOffers(data).map(({ offer, replaced }) => <OfferCard key={offer.id} o={offer} replaced={replaced} onChange={reload} />) : null}
      {data && !data.length ? (
        <Empty
          title="No offers yet"
          body="Offers you make on cars for sale appear here."
          action={<Button label="Browse cars for sale" onPress={() => router.push({ pathname: "/(tabs)/explore", params: { mode: "buy" } })} />}
        />
      ) : null}
    </ScrollView>
  );
}
