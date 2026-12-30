import { useRouter } from "expo-router";
import { RefreshControl, ScrollView } from "react-native";

import { market, rows, type Offer } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { OfferCard, foldOffers } from "@/components/OfferCard";
import { Empty, Loading } from "@/components/UI";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { offersWaitingFirst } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  page: { backgroundColor: palette.bg },
  content: { paddingHorizontal: t.gutter, paddingVertical: t.spacing.md, gap: t.spacing.md, width: "100%", maxWidth: t.px(42), alignSelf: "center" },
}));

/** Offers buyers made on my cars for sale, waiting ones first. Offers I made as a buyer are under Buying. */
export default function OffersReceivedScreen(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { data, loading, error, reload } = useLoad<Offer[]>(async () => offersWaitingFirst(rows(await market.myOffers("seller"))));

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
          title="No offers on your cars yet"
          body="Offers buyers make on your cars for sale appear here."
          action={<Button label="My listings" onPress={() => router.push("/(tabs)/sell")} />}
        />
      ) : null}
    </ScrollView>
  );
}
