import { type RefObject, useEffect, useRef } from "react";

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const useAtraparFoco = (contenedor: RefObject<HTMLElement | null>, alEscapar: () => void): void => {
  const alEscaparActual = useRef(alEscapar);

  useEffect(() => {
    alEscaparActual.current = alEscapar;
  });

  useEffect(() => {
    const elemento = contenedor.current;
    if (!elemento) return undefined;
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const enfocables = () => [...elemento.querySelectorAll<HTMLElement>(ENFOCABLES)];
    (elemento.querySelector<HTMLElement>("input, select") ?? enfocables()[0])?.focus();

    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        alEscaparActual.current();
        return;
      }
      if (evento.key !== "Tab") return;
      const lista = enfocables();
      const primero = lista[0];
      const ultimo = lista.at(-1);
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo?.focus();
      }
      if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero?.focus();
      }
    };

    elemento.addEventListener("keydown", alPresionar);
    return () => {
      elemento.removeEventListener("keydown", alPresionar);
      anterior?.focus();
    };
  }, [contenedor]);
};
