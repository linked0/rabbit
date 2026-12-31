import { bi, type Bi } from "@/lib/demo-scenarios";

// 노천카페(cafe.tsx)의 이름과 메뉴. 로봇 바리스타가 무엇을 파는지 서버도 알아야 해서(lib/npc-scene.ts) 그림과 따로 둔다.

// 이름은 jay 가 정했다 (2026-12-31: "토끼굴 카페를 School of Life Cafe로 만들고"). 같은 이름의 학교(The School of Life)와는 관계가 없어서, 메뉴 아래에 그렇게 적어 둔다 (cafe.tsx).
export const CAFE_NAME = bi("School of Life Café", "스쿨 오브 라이프 카페");
// 값은 JYVE 다 (jay, 2026-12-27: "가격이 JYVE로 나타나고"). 1 JYVE 가 동전 한 닢이라, 낼 때 날아가는 동전의 수가 곧 값이다 (coins.tsx). 고르면 지갑의 JYVE 가 그만큼 로봇의 지갑으로 간다 (/api/town/pay). devnet 의 시험용 토큰이라 진짜 돈은 아니다.
type Kind = "drink" | "cake" | "croissant" | "cookies" | "muffin";
export type Treat = { key: string; icon: string; name: Bi; price: number; kind: Kind; color?: string; top?: string };
export const DRINKS: Treat[] = [
  { key: "americano", icon: "☕", name: bi("Americano", "아메리카노"), price: 8, kind: "drink" },
  { key: "latte", icon: "☕", name: bi("Caffè Latte", "카페라테"), price: 9, kind: "drink" },
  { key: "caramel", icon: "🧋", name: bi("Iced Caramel Macchiato", "아이스 카라멜 마키아토"), price: 12, kind: "drink" },
  { key: "coldbrew", icon: "🧊", name: bi("Cold Brew", "콜드브루"), price: 10, kind: "drink" },
  { key: "matcha", icon: "🍵", name: bi("Green Tea Latte", "그린티 라테"), price: 11, kind: "drink" },
  { key: "cocoa", icon: "🍫", name: bi("Hot Chocolate", "핫초콜릿"), price: 10, kind: "drink" },
  { key: "berry", icon: "🍓", name: bi("Strawberry Smoothie", "딸기 스무디"), price: 13, kind: "drink" },
  { key: "frappe", icon: "🥤", name: bi("Mocha Cream Frappé", "모카 크림 프라페"), price: 14, kind: "drink" },
];
export const CAKES: Treat[] = [
  { key: "shortcake", icon: "🍰", name: bi("Strawberry Shortcake", "딸기 쇼트케이크"), price: 15, kind: "cake", color: "#fff1d6", top: "#e8394a" },
  { key: "cheesecake", icon: "🍰", name: bi("New York Cheesecake", "뉴욕 치즈케이크"), price: 16, kind: "cake", color: "#f6df9c", top: "#c98a4a" },
  { key: "chocolate", icon: "🍫", name: bi("Chocolate Cake", "초콜릿 케이크"), price: 15, kind: "cake", color: "#6b3c22", top: "#3b2012" },
  { key: "croissant", icon: "🥐", name: bi("Butter Croissant", "버터 크루아상"), price: 9, kind: "croissant" },
  { key: "cookies", icon: "🍪", name: bi("Chocolate Chip Cookies", "초코칩 쿠키"), price: 8, kind: "cookies" },
  { key: "muffin", icon: "🧁", name: bi("Blueberry Muffin", "블루베리 머핀"), price: 10, kind: "muffin" },
];
/** What goes well together, a drink and a bake. */
export const PAIRS: [drink: string, cake: string][] = [["latte", "croissant"], ["americano", "cheesecake"], ["berry", "shortcake"], ["matcha", "cookies"]];
/** What something costs, as the menu and the robot write it. */
export const priced = (n: number) => `${n} JYVE`;
/** The treat with this key, or undefined. */
export const treatOf = (key: unknown): Treat | undefined => [...DRINKS, ...CAKES].find((t) => t.key === key);
/** An order: always a drink and something to eat, together (jay, 2026-12-27: "음료랑 케익은 같이 시키는 걸로"). Its key is the two keys with a plus between them, "latte+croissant". */
export type Meal = { key: string; drink: Treat; cake: Treat; price: number; name: Bi };
export const mealKey = (drink: string, cake: string) => `${drink}+${cake}`;
/** The order with this key, or undefined unless it is one drink and one cake or bake. */
export const mealOf = (key: unknown): Meal | undefined => {
  const [d, c, more] = typeof key === "string" ? key.split("+") : [], drink = DRINKS.find((t) => t.key === d), cake = CAKES.find((t) => t.key === c);
  return drink && cake && more === undefined ? { key: mealKey(drink.key, cake.key), drink, cake, price: drink.price + cake.price, name: bi(`${drink.name.en} and ${cake.name.en}`, `${drink.name.ko} 하나랑 ${cake.name.ko} 하나`) } : undefined;
};
/** How far an order has come. First the money: her wallet is looked at (`checking`), the rabbit gives her some JYVE if she is short (`gift`), and she pays (`paying`).
 *  Then the robot makes it and brings it, she has it in front of her (`served`), and it's `done`. */
export type OrderStage = "checking" | "gift" | "paying" | "making" | "bringing" | "served" | "done";
