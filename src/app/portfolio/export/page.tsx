import { redirect } from "next/navigation";
import { ROUTES } from "@/constants/routes";

// 예전 내보내기 주소. 새 내보내기 화면(/portfolio/preview)으로 보낸다.
export default function PortfolioExportPage() {
  redirect(ROUTES.PORTFOLIO_PREVIEW);
}
