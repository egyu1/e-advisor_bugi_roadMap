import { ButtonLink } from "@/components/ui";
import Link from "next/link";
import { ROUTES } from "@/constants/routes";
import styles from "./Landing.module.css";

export function Landing() {
  return (
    <div className={styles.landing}>
      <header>
        <Link
          className={styles.logo}
          href={ROUTES.HOME}
          aria-label="부기로드맵 홈"
        />
        <nav aria-label="계정">
          <ButtonLink href={ROUTES.SIGNUP}>회원가입</ButtonLink>
          <ButtonLink variant="primary" href={ROUTES.LOGIN}>
            로그인
          </ButtonLink>
        </nav>
      </header>
      <main>
        <section className={styles.hero}>
          <h1>
            한성대학교 진로 설계
            <br />
            부기랑 함께, 내 진로를 그려봐!
          </h1>
          <p>목표 직무부터 학기별 수강 계획까지</p>
          <div className={styles.actions}>
            <ButtonLink
              variant="primary"
              className={styles.start}
              href={ROUTES.LOGIN}
            >
              로그인하고 시작하기 <span aria-hidden="true">→</span>
            </ButtonLink>
            <div>
              처음이신가요? <Link href={ROUTES.SIGNUP}>회원가입</Link>
            </div>
          </div>
        </section>
        <ol aria-label="로드맵 만들기 순서">
          <li>진로 선택</li>
          <li>과목 담기</li>
          <li>로드맵 완성</li>
        </ol>
      </main>
      <footer>
        <Link href={ROUTES.STATUS_PREVIEW}>상태 테스트</Link>
      </footer>
    </div>
  );
}
