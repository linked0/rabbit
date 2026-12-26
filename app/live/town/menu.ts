import { bi, type Bi } from "@/lib/demo-scenarios";

// 노천카페(cafe.tsx)의 이름과 메뉴. 로봇 바리스타가 무엇을 파는지 서버도 알아야 해서(lib/npc-scene.ts) 그림과 따로 둔다.

export const CAFE_NAME = bi("Rabbit Hole Café", "토끼굴 카페");
type Kind = "drink" | "cake" | "croissant" | "cookies" | "muffin";
export type Treat = { key: string; icon: string; name: Bi; kind: Kind; color?: string; top?: string };
export const DRINKS: Treat[] = [
  { key: "americano", icon: "☕", name: bi("Americano", "아메리카노"), kind: "drink" },
  { key: "latte", icon: "☕", name: bi("Caffè Latte", "카페라테"), kind: "drink" },
  { key: "caramel", icon: "🧋", name: bi("Iced Caramel Macchiato", "아이스 카라멜 마키아토"), kind: "drink" },
  { key: "coldbrew", icon: "🧊", name: bi("Cold Brew", "콜드브루"), kind: "drink" },
  { key: "matcha", icon: "🍵", name: bi("Green Tea Latte", "그린티 라테"), kind: "drink" },
  { key: "cocoa", icon: "🍫", name: bi("Hot Chocolate", "핫초콜릿"), kind: "drink" },
  { key: "berry", icon: "🍓", name: bi("Strawberry Smoothie", "딸기 스무디"), kind: "drink" },
  { key: "frappe", icon: "🥤", name: bi("Mocha Cream Frappé", "모카 크림 프라페"), kind: "drink" },
];
export const CAKES: Treat[] = [
  { key: "shortcake", icon: "🍰", name: bi("Strawberry Shortcake", "딸기 쇼트케이크"), kind: "cake", color: "#fff1d6", top: "#e8394a" },
  { key: "cheesecake", icon: "🍰", name: bi("New York Cheesecake", "뉴욕 치즈케이크"), kind: "cake", color: "#f6df9c", top: "#c98a4a" },
  { key: "chocolate", icon: "🍫", name: bi("Chocolate Cake", "초콜릿 케이크"), kind: "cake", color: "#6b3c22", top: "#3b2012" },
  { key: "croissant", icon: "🥐", name: bi("Butter Croissant", "버터 크루아상"), kind: "croissant" },
  { key: "cookies", icon: "🍪", name: bi("Chocolate Chip Cookies", "초코칩 쿠키"), kind: "cookies" },
  { key: "muffin", icon: "🧁", name: bi("Blueberry Muffin", "블루베리 머핀"), kind: "muffin" },
];
