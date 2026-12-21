import { Suspense } from "react";
import Funding from "../_ui/Funding";

export const metadata = { title: "Add funds" };

export default function FundingPage() {
  return <Suspense><Funding /></Suspense>;
}
