import { preview } from "@/mocks/preview.mock";
import { useState } from "react";
import {
  Accordion,
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  ConfirmDialog,
  Dialog,
  Field,
  Input,
  ProgressBar,
  RadioGroup,
  SearchInput,
  SegmentedControl,
  Select,
  Spinner,
  Toast,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";

export function UiPreview() {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(true);
  const [visibility, setVisibility] = useState("private");
  const [mode, setMode] = useState("counseling");
  const [modal, setModal] = useState<"move" | "add" | null>(null);
  const [toast, setToast] = useState<"success" | "error" | null>(null);
  const [term, setTerm] = useState("next");

  return (
    <main className="advisor-root p-6 max-[1001px]:p-3 max-[761px]:p-0">
      <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
        <header className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
          <div>
            <h1 className="text-2xl font-bold">공통 UI 미리보기</h1>
            <p className="text-muted">
              예시 데이터로 동작하며 실제 로드맵에 저장되지 않습니다.
            </p>
          </div>
          <ButtonLink href={ROUTES.STATUS_PREVIEW}>상태 미리보기로</ButtonLink>
        </header>
        <Card title="버튼과 입력">
          <div className="advisor-row">
            <Button onClick={() => setToast("success")}>저장</Button>
            <Button variant="secondary" onClick={() => setToast(null)}>
              취소
            </Button>
            <Button variant="danger" onClick={() => setToast("error")}>
              삭제
            </Button>
            <Button loading loadingLabel="저장 중…">
              저장
            </Button>
            <Button disabled>비활성</Button>
          </div>
          <Field label="이메일" htmlFor="email">
            <Input id="email" type="email" placeholder="이메일 입력" />
          </Field>
          <Input
            aria-label="오류 예시"
            aria-invalid="true"
            aria-describedby="email-error"
            defaultValue={preview.invalidEmail}
          />
          <p id="email-error" className="text-danger">
            이메일 주소를 확인하세요.
          </p>
          <Input aria-label="비활성 예시" disabled value="수정 불가" />
          <SearchInput aria-label="과목 검색" placeholder="과목명 검색" />
          <Select aria-label="학기 선택" defaultValue="">
            <option value="" disabled>
              학기 선택
            </option>
            <option>{preview.summary}</option>
          </Select>
        </Card>
        <Card title="선택과 학업 정보">
          <Checkbox checked={checked} onChange={setChecked}>
            개설 과목만
          </Checkbox>
          <Checkbox disabled checked={false} onChange={setChecked}>
            선택 불가
          </Checkbox>
          <RadioGroup
            label="공개 설정"
            value={visibility}
            onChange={setVisibility}
            options={[
              { value: "private", label: "비공개" },
              { value: "public", label: "공개" },
            ]}
          />
          <SegmentedControl
            label="활용 방식"
            value={mode}
            onChange={setMode}
            options={[
              { value: "counseling", label: "상담용" },
              { value: "career", label: "취업용" },
            ]}
          />
          <div className="advisor-row">
            <Badge variant="required">전공필수</Badge>
            <Badge variant="completed">이수 완료</Badge>
            <Badge variant="ongoing">수강 중</Badge>
          </div>
          {preview.progress.requiredCredits !== null ? (
            <ProgressBar
              label="총 학점"
              value={preview.progress.totalCredits}
              max={preview.progress.requiredCredits}
            />
          ) : (
            <span>졸업요건 미정</span>
          )}
          <Accordion
            summary={preview.summary}
            open={open}
            onToggle={() => setOpen(!open)}
          >
            <p className="mt-3">{preview.course}</p>
          </Accordion>
        </Card>
        <Card title="모달">
          <div className="advisor-row">
            <Button onClick={() => setModal("add")}>학기 추가</Button>
            <Button variant="secondary" onClick={() => setModal("move")}>
              과목 이동
            </Button>
          </div>
          <ConfirmDialog
            open={modal === "add"}
            title="다음 학기를 추가할까요?"
            description={preview.next + " · 상한 " + preview.limit + "학점"}
            confirmLabel="학기 추가"
            onClose={() => setModal(null)}
            onConfirm={() => {
              setModal(null);
              setToast("success");
            }}
          />
          <Dialog
            open={modal === "move"}
            title="과목 이동"
            description={preview.move}
            onClose={() => setModal(null)}
          >
            <Select
              aria-label="옮길 학기"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            >
              <option value="next">{preview.next}</option>
              <option value="full">{preview.firstTerm}</option>
            </Select>
            {term === "full" && (
              <Alert tone="error">학점 상한을 초과했어요.</Alert>
            )}
          </Dialog>
        </Card>
        <Card title="알림과 대기">
          <Alert>저장 전 변경 사항이 있어요.</Alert>
          <Alert tone="error">학점 상한을 초과했어요.</Alert>
          <div className="advisor-row">
            <Spinner label="추천 중" />
            <Spinner label="PDF 생성 중" size="medium" />
          </div>
          <div className="advisor-row">
            <Button onClick={() => setToast("success")}>성공 알림</Button>
            <Button variant="secondary" onClick={() => setToast("error")}>
              오류 알림
            </Button>
          </div>
        </Card>
        {toast && (
          <Toast key={toast} tone={toast} onDismiss={() => setToast(null)}>
            {toast === "success" ? "처리했어요." : "처리하지 못했어요."}
          </Toast>
        )}
      </div>
    </main>
  );
}
