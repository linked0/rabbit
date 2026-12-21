import type { Metadata } from "next";
import Nav from "../../Nav";
import VerexProvider from "./_ui/Provider";
import Shell from "./_ui/Shell";
import s from "./_ui/verex.module.css";

// Verex — Jayverse 의 예측 시장 (2026-12-20). 예전에는 다른 주소의 사이트였고, 지금은 이 사이트의 화면이다.
// 마켓을 만들고 결과를 정하는 운영 화면은 여기에 없다.
export const metadata: Metadata = {
  title: { default: "Verex — jaylabs", template: "%s — Verex" },
  description: "Verex, the prediction market of Jayverse. Test tokens only.",
};

export default function VerexLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav />
      <main className={`stack-main ${s.root}`} style={{ maxWidth: 1440 }}>
        <VerexProvider>
          <Shell />
          <div className={s.body}>{children}</div>
        </VerexProvider>
      </main>
    </>
  );
}
