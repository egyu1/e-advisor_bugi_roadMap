import { CredentialForm } from "./CredentialForm";

export function Login({ configured }: { configured: boolean }) {
  return <CredentialForm mode="login" configured={configured} />;
}
