import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { Button, Glass, SegmentedControl } from "glisse";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import type { Departure } from "../lib/departures";
import { departuresQuery } from "../lib/departures.functions";
import { departureAdvice } from "../lib/advice";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "豊洲駅 発車案内 | 有楽町線・都営バス" },
      {
        name: "description",
        content:
          "豊洲駅を出発する東京メトロ有楽町線と都営バスの時刻・種別・行先をリアルタイムに表示します。",
      },
      { property: "og:title", content: "豊洲駅 発車案内" },
      { property: "og:description", content: "有楽町線と都営バスの発車時刻を電光掲示板風に表示。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.query({ ...departuresQuery, staleTime: "static" }),
  component: Index,
  errorComponent: BoardError,
  notFoundComponent: () => <p className="p-8 text-center">見つかりません</p>,
});

function useClock(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, []);
  return now;
}

function typeClass(type: string): string {
  if (type.includes("急行") || type.includes("快速")) {
    return "text-led-red";
  }
  if (type.includes("各駅") || type === "各停") {
    return "text-led-green";
  }
  return "text-led-orange";
}

function Board({
  title,
  rows,
  empty,
  platformLabel,
}: {
  title: string;
  rows: Array<Departure>;
  empty: string;
  platformLabel: string;
}): ReactElement {
  const [showThrough, setShowThrough] = useState(false);
  useEffect(() => {
    const id = setInterval(() => {
      setShowThrough((value) => !value);
    }, 1500);
    return () => {
      clearInterval(id);
    };
  }, []);

  return (
    <div className="led-board overflow-hidden rounded-xl">
      <div className="flex items-center justify-between border-b border-led-frame px-4 py-2 text-sm text-led-white">
        <span>{title}</span>
        <span className="text-led-orange">{platformLabel}</span>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-led-orange">{empty}</p>
      ) : (
        <ul>
          {rows.map((d, i) => {
            const label = d.through !== undefined && showThrough ? d.through : d.type;
            return (
              <li
                key={`${d.time}-${d.platform}-${d.destination}-${String(i)}`}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-led-frame/60 px-4 py-2 text-xl sm:grid sm:grid-cols-[6rem_5rem_minmax(0,1fr)_auto_2.5rem] sm:items-center sm:gap-3 sm:text-2xl"
              >
                <span className={`min-w-0 break-words text-xl leading-tight ${typeClass(label)}`}>
                  {label}
                </span>
                <span className="text-led-orange tabular-nums">{d.time}</span>
                <span className="order-last w-full min-w-0 break-words leading-tight text-led-white sm:order-none sm:w-auto">
                  {d.destination}
                  {d.isLast ? (
                    <span className="ml-2 whitespace-nowrap text-led-red">終電</span>
                  ) : null}
                </span>
                <span className="ml-auto text-right text-base text-led-red sm:ml-0 sm:text-lg">
                  {departureAdvice(d.minutes) ?? ""}
                </span>
                <span className="text-right text-led-green">{d.platform}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Index(): ReactElement {
  const { data, isFetching } = useSuspenseQuery(departuresQuery);
  const [tab, setTab] = useState("all");
  const now = useClock();
  const metroEmpty =
    data.metroStatus === "missing-key"
      ? "只今、運行情報を準備しています"
      : data.metroStatus === "error"
        ? "データを取得できませんでした"
        : "本日の運転は終了しました";
  const updatedAt = new Date(data.fetchedAt).toLocaleTimeString("ja-JP", {
    timeZone: "Asia/Tokyo",
  });
  const busRealtimeUpdatedAt =
    data.busRealtimeAt === null
      ? null
      : new Date(data.busRealtimeAt).toLocaleTimeString("ja-JP", {
          timeZone: "Asia/Tokyo",
        });
  const busPoleSummary = Object.entries(data.busPoles)
    .toSorted(([a], [b]) => Number(a) - Number(b))
    .map(([pole, count]) => `${pole}番 ${String(count)}台`)
    .join(" / ");

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <Glass className="flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Toyosu Station</p>
            <h1 className="text-[34px] font-bold leading-tight">豊洲駅 発車案内</h1>
            <p className="mt-1 text-sm font-medium text-foreground">
              {data.serviceDate}（{data.holiday ? "土休日ダイヤ" : "平日ダイヤ"}）
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-4xl font-semibold tabular-nums">
              {now === null
                ? "--:--:--"
                : now.toLocaleTimeString("ja-JP", { timeZone: "Asia/Tokyo" })}
            </span>
            <span className="text-sm font-medium text-foreground">
              {isFetching ? "更新中…" : "30秒ごとに自動更新"}
            </span>
          </div>
        </Glass>

        {data.alerts.length > 0 ? (
          <Glass className="rounded-2xl p-4 text-sm">
            <p className="font-semibold">運行情報</p>
            {data.alerts.map((a) => (
              <p key={a} className="mt-1">
                {a}
              </p>
            ))}
          </Glass>
        ) : null}

        <div className="flex justify-center">
          <SegmentedControl
            aria-label="表示切替"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: "all", label: "すべて" },
              { value: "metro", label: "有楽町線" },
              { value: "bus", label: "都営バス" },
            ]}
          />
        </div>

        {tab === "bus" ? null : (
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">東京メトロ 有楽町線</h2>
            <Board
              title="種別　時刻　行先"
              platformLabel="番線"
              rows={data.metro}
              empty={metroEmpty}
            />
          </section>
        )}

        {tab === "metro" ? null : (
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">都営バス 豊洲駅前</h2>
            <Board
              title="系統　時刻　行先"
              platformLabel="のりば"
              rows={data.bus}
              empty={
                data.busStatus === "error"
                  ? "データを取得できませんでした"
                  : "本日の運行は終了しました"
              }
            />
            {busRealtimeUpdatedAt === null ? (
              <p className="text-sm text-muted-foreground">
                現在 豊洲駅前付近のバス: 情報を取得できません（ODPT）
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  現在 豊洲駅前付近のバス: {data.busesAtStop}台（ODPT 更新 {busRealtimeUpdatedAt}）
                </p>
                {busPoleSummary === "" ? null : (
                  <p className="text-sm text-muted-foreground">のりば別: {busPoleSummary}</p>
                )}
              </>
            )}
          </section>
        )}

        <p className="text-center text-xs text-muted-foreground">
          データ: 公共交通オープンデータセンター (ODPT)・時刻表に基づく表示です。表示更新{" "}
          {updatedAt}
        </p>
      </div>
    </main>
  );
}

function BoardError({ error, reset }: ErrorComponentProps): ReactElement {
  const router = useRouter();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
      <p>発車案内を読み込めませんでした。{error instanceof Error ? error.message : ""}</p>
      <Button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        再読み込み
      </Button>
    </div>
  );
}
