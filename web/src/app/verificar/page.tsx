import type { Metadata } from "next";
import { Verifier } from "@/components/verifier/Verifier";

export const metadata: Metadata = {
  title: "Verificar documento",
  description:
    "Comprueba si un PDF es auténtico y sigue vigente. La huella se calcula en tu dispositivo: el documento nunca se sube.",
};

export default function VerificarPage() {
  return <Verifier />;
}
