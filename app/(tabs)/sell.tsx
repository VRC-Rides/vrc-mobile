import { useRouter } from "expo-router";
import { useCallback } from "react";
import { Image, RefreshControl, ScrollView, Text, View } from "react-native";

import { cars, market, rows, type Offer, type OwnerSaleListing, type OwnerVehicle } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/Chrome";
import { OfferCard, foldOffers } from "@/components/OfferCard";
import { offersWaitingFirst } from "@/lib/format";
import { TodoList, useTodo } from "@/components/TodoList";
import { AdminWork, TradeBlockNotice } from "@/components/TradeBlock";
import { useTradeBlock } from "@/lib/tradeBlock";
import { Badge, ListRow, Loading } from "@/components/UI";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { money } from "@/lib/format";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

/** Natural shape of assets/sell-car.webp, so the whole car shows. */
const HERO_RATIO = 1100 / 733;

const useStyles = makeStyles((t) => ({
  page: { backgroundColor: palette.bg },
  content: { paddingBottom: t.spacing.xl, width: "100%", maxWidth: t.px(46), alignSelf: "center" },
  hero: { width: "100%", backgroundColor: palette.surfaceAlt },
  pad: { paddingHorizontal: t.gutter, paddingVertical: t.px(1.1) },
  todoPad: { paddingHorizontal: t.gutter },
  h2: { ...t.typography.h2, color: palette.text },
  soft: { ...t.typography.body, color: palette.textMuted, marginTop: t.px(0.3), marginBottom: t.px(0.9) },
  stacked: { borderTopWidth: 1, borderTopColor: palette.border, paddingTop: t.px(1.4) },
  sectionHead: { ...t.typography.h2, color: palette.text, paddingHorizontal: t.gutter, paddingTop: t.px(1.1), paddingBottom: t.spacing.sm },
  list: { paddingHorizontal: t.gutter },
  offers: { paddingHorizontal: t.gutter, gap: t.spacing.md },
  choices: { flexDirection: "row", flexWrap: "wrap", columnGap: t.px(2), rowGap: t.px(1.4) },
  choice: { flexGrow: 1, flexBasis: t.px(18) },
  addRow: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
  addButton: { flexGrow: 1, flexBasis: t.px(18) },
}));

/** The todo kinds that belong on the Sell tab; trips and messages show elsewhere. */
const SELL_KINDS = ["offer_to_answer", "booking_request", "claim_to_answer", "listing_incomplete", "payouts_setup"];

interface Mine {
  cars: OwnerVehicle[];
  listings: OwnerSaleListing[];
  offers: Offer[];
}

/** Owners see their cars, listings and offers first; everyone sees the two ways to sell or rent out a car. */
export default function SellScreen(): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const { user } = useAuth();
  const block = useTradeBlock();
  const { data, loading, reload } = useLoad<Mine | null>(async () => {
    if (!user) return null;
    const [mine, listings, offers] = await Promise.all([
      cars.mine().catch(() => [] as OwnerVehicle[]),
      market.mine().catch(() => [] as OwnerSaleListing[]),
      market.myOffers("seller").catch(() => [] as never),
    ]);
    return { cars: mine, listings, offers: rows(offers) };
  }, [user?.id]);

  const todo = useTodo();
  const todoReload = todo.reload;
  // After an action (answering an offer) the list and "Needs you now" both change.
  const reloadAll = useCallback(async () => {
    await Promise.all([reload(), todoReload()]);
  }, [reload, todoReload]);
  useReloadOnFocus(reload);
  const toSell = (): void => {
    if (user) router.push("/sell/new");
    else router.push({ pathname: "/(auth)/login", params: { next: "/sell/new" } });
  };
  const toRent = (): void => {
    if (user) router.push("/car/new");
    else router.push({ pathname: "/(auth)/login", params: { next: "/car/new" } });
  };

  const hasAny = !!data && (data.cars.length > 0 || data.listings.length > 0 || data.offers.length > 0);

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      <PageHeader title="Sell or rent out your car" />
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        refreshControl={user ? <RefreshControl refreshing={loading && !!data} onRefresh={reload} /> : undefined}
      >
        {user && loading && !data ? <Loading /> : null}
        {block ? (
          <View style={styles.pad}>{block.kind === "admin" ? <AdminWork /> : <TradeBlockNotice block={block} />}</View>
        ) : null}

        {user && hasAny && data ? (
          <>
            <View style={[styles.pad, styles.addRow]}>
              {block ? null : (
                <View style={styles.addButton}>
                  <Button label="List another car for rent" variant="secondary" onPress={toRent} />
                </View>
              )}
              {block ? null : (
                <View style={styles.addButton}>
                  <Button label="List another car for sale" variant="secondary" onPress={toSell} />
                </View>
              )}
              <View style={styles.addButton}>
                <Button label="Calendar of your cars" variant="secondary" onPress={() => router.push("/calendar" as never)} />
              </View>
            </View>
            <View style={styles.todoPad}>
              <TodoList items={todo.items} kinds={SELL_KINDS} />
            </View>
            {data.offers.length ? (
              <>
                <Text style={styles.sectionHead}>Offers received</Text>
                <View style={styles.offers}>
                  {foldOffers(offersWaitingFirst(data.offers)).map(({ offer, replaced }) => (
                    <OfferCard key={offer.id} o={offer} replaced={replaced} onChange={reloadAll} />
                  ))}
                </View>
              </>
            ) : null}
            {data.cars.length ? (
              <>
                <Text style={styles.sectionHead}>Your cars</Text>
                <View style={styles.list}>
                  {data.cars.map((c) => (
                    <ListRow
                      key={c.id}
                      title={`${c.year} ${c.make} ${c.model}`}
                      subtitle={
                        c.is_listed
                          ? c.daily_rate
                            ? `${money(c.daily_rate, c.currency)} a day`
                            : "No price yet"
                          : c.can_publish
                            ? "Ready. Open it and press Publish."
                          : c.is_active === false && !c.is_draft
                            ? "Paused. Turn the listing on when you are ready."
                            : `Continue: ${(c.checklist ?? []).find((x) => !x.done)?.todo ?? "finish the details"}`
                      }
                      right={<Badge status={c.is_listed ? "active" : "draft"} label={c.is_listed ? "Listed" : c.is_active === false && !c.is_draft ? "Paused" : "Draft"} />}
                      onPress={() => router.push({ pathname: "/car/[id]", params: { id: String(c.id) } })}
                    />
                  ))}
                </View>
              </>
            ) : null}
            {data.listings.length ? (
              <>
                <Text style={styles.sectionHead}>Your cars for sale</Text>
                <View style={styles.list}>
                  {data.listings.map((l) => (
                    <ListRow
                      key={l.id}
                      title={l.title}
                      subtitle={`${money(l.asking_price, l.currency)}, ${l.open_offer_count} open offer${l.open_offer_count === 1 ? "" : "s"}`}
                      right={<Badge status={l.status} />}
                      onPress={() => router.push({ pathname: "/sell/[id]", params: { id: String(l.id) } })}
                    />
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : null}

        {!(user && loading && !data) && !hasAny && !block ? (
          <>
            {!hasAny ? <Image source={require("../../assets/sell-car.webp")} style={[styles.hero, { height: Math.min(t.width, t.px(46)) / HERO_RATIO }]} resizeMode="cover" accessibilityLabel="A cream 1962 Lincoln Continental sedan" /> : null}
            <View style={[styles.pad, styles.choices]}>
              <View style={styles.choice}>
                <Text style={styles.h2}>Sell your car</Text>
                <Text style={styles.soft}>List it for free, take offers and agree the sale directly with the buyer.</Text>
                <Button label="List it for sale" onPress={toSell} />
              </View>
              <View style={[styles.choice, t.wide && t.width > t.height ? null : styles.stacked]}>
                <Text style={styles.h2}>Rent it out</Text>
                <Text style={styles.soft}>Set your own price, dates and rules. Get paid 24 hours after each trip.</Text>
                <Button label="List it for rent" variant="secondary" onPress={toRent} />
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
