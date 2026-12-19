import { NextResponse } from "next/server";
import { STOCKS, officialAt, replayQuote, sessionAt } from "@/lib/jyse";
import { hourLabel } from "@/lib/weekend-data";

export const dynamic = "force-dynamic";

/// JYSE 의 공식 가격 하나. ?symbol=JAYX 는 지금, &weekend=gap&hour=22 를 붙이면 시험용 주말의 그 시각. 가격은 모두 지어낸 것이라 누구나 읽는다.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const stock = STOCKS.find((s) => s.symbol === q.get("symbol")?.toUpperCase());
  if (!stock) return NextResponse.json({ error: "not listed on JYSE" }, { status: 404 });
  const base = { exchange: "JYSE", madeUp: true, symbol: stock.symbol };

  const weekend = q.get("weekend");
  if (weekend !== null) {
    const r = stock.symbol === "JAYX" && q.get("hour") ? replayQuote(weekend, Number(q.get("hour"))) : null;
    if (!r) return NextResponse.json({ error: "test weekends: JAYX only, weekend calm | drop | gap | thin, hour 0 to 48" }, { status: 400 });
    return NextResponse.json({ ...base, price: r.price, session: r.session, asOf: `${hourLabel(r.asOfHour).en} New York, ${weekend}` });
  }
  const now = new Date();
  const { price, asOf } = officialAt(stock, now);
  return NextResponse.json({ ...base, price, session: sessionAt(now), asOf: asOf.toISOString() });
}
