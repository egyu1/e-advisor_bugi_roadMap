"use client";

// 서버 데이터를 불러오는 동안·실패했을 때 공통으로 보여 주는 화면.
import type { ReactNode } from "react";
import { BugiLoading } from "@/components/loading/BugiLoading";
import type { BugiLoadingVariant } from "@/components/loading/loading-variants";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import type { ApiError } from "@/lib/client/api";

export function ApiErrorNotice({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  if (error.status === 401) {
    return (
      <div className="advisor-stack advisor-stack-tight">
        <Notice error>로그인이 필요합니다. 로그인한 뒤 다시 열어 주세요.</Notice>
        <div>
          <ButtonLink variant="primary" href={ROUTES.LOGIN}>
            로그인하기
          </ButtonLink>
        </div>
      </div>
    );
  }
  return (
    <div className="advisor-stack advisor-stack-tight">
      <Notice error>{error.message}</Notice>
      {onRetry && (
        <div>
          <Button variant="secondary" onClick={onRetry}>
            다시 시도
          </Button>
        </div>
      )}
    </div>
  );
}

export function ApiGate({
  loading,
  error,
  onRetry,
  variant = "connect",
  title,
  children,
}: {
  loading: boolean;
  error?: ApiError;
  onRetry?: () => void;
  variant?: BugiLoadingVariant;
  title?: string;
  children: ReactNode;
}) {
  if (error) return <ApiErrorNotice error={error} onRetry={onRetry} />;
  if (loading) return <BugiLoading variant={variant} title={title} layout="panel" />;
  return <>{children}</>;
}
