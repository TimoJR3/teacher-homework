"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { createScene } from "./scene";
import "./entrance.css";

const colors = { sage: "Шалфей", rose: "Пудровый", iris: "Лаванда" };

export function Entrance({ children, direct }: { children: ReactNode; direct: boolean }) {
  const book = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLCanvasElement>(null);
  const controls = useRef<{ play: (toEnd: boolean) => void; skip: () => void; color: (key: string) => void } | null>(null);

  useEffect(() => {
    const root = book.current!;
    const canvas = stage.current!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const firstField = root.querySelector<HTMLInputElement | HTMLButtonElement>("#login-email, #demo-teacher")!;
    const opener = root.querySelector<HTMLButtonElement>(".book-toggle")!;
    let disposed = false;
    let request = 0;
    let observer: ResizeObserver | undefined;
    let timeout = 0;
    function fallback() {
      cancelAnimationFrame(request);
      observer?.disconnect();
      clearTimeout(timeout);
      root.dataset.state = "static";
      controls.current = null;
    }
    function connect() {
      const scene = createScene(canvas);
      if (!scene) { fallback(); return; }
      const theme = new MutationObserver(scene.refreshPaper);
      const last = scene.last;
      let frame = 0;
      function paint(at: number) {
        frame = at;
        scene!.render(at);
        root.dataset.frame = at.toFixed(2);
      }
      function finish(open: boolean, focus = false) {
        cancelAnimationFrame(request);
        paint(open ? last : 0);
        root.dataset.state = open ? "open" : "closed";
        if (focus) (open ? firstField : opener).focus({ preventScroll: true });
      }
      function play(open: boolean) {
        cancelAnimationFrame(request);
        if (media.matches) return finish(true, true);
        const from = frame;
        let start: number | undefined;
        root.dataset.state = open ? "opening" : "closing";
        function tick(time: number) {
          start ??= time;
          const at = from + (time - start) * 0.03 * (open ? 1 : -1);
          if (at >= last && open || at <= 0 && !open) {
            finish(open, true);
          } else {
            paint(at);
            request = requestAnimationFrame(tick);
          }
        }
        request = requestAnimationFrame(tick);
      }
      function change() {
        if (media.matches) finish(true, root.contains(document.activeElement));
      }
      function keydown(event: KeyboardEvent) {
        if (event.key === "Escape" && root.dataset.state === "opening") finish(true, true);
      }
      const api = {
        play, skip: () => finish(true, true),
        async color(key: string) {
          if (!await scene!.color(key) || disposed) return;
          root.querySelectorAll<HTMLButtonElement>("[data-color]").forEach(button => {
            button.setAttribute("aria-pressed", String(button.dataset.color === key));
          });
        }
      };
      timeout = window.setTimeout(fallback, 2200);
      scene.ready.then(ok => {
        if (disposed || root.dataset.state === "static") return;
        if (!ok) return fallback();
        clearTimeout(timeout);
        scene.refreshPaper();
        theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
        scene.resize();
        finish(direct || media.matches || root.matches(":focus-within") || (firstField instanceof HTMLInputElement && !!firstField.value));
        observer = new ResizeObserver(scene.resize);
        observer.observe(canvas);
        controls.current = api;
        media.addEventListener("change", change);
        window.addEventListener("keydown", keydown);
      }).catch(() => { if (!disposed) fallback(); });
      return () => {
        theme.disconnect();
        media.removeEventListener("change", change);
        window.removeEventListener("keydown", keydown);
      };
    }
    let disconnect: (() => void) | undefined;
    try { disconnect = connect(); } catch { fallback(); }
    return () => {
      disposed = true;
      cancelAnimationFrame(request);
      clearTimeout(timeout);
      observer?.disconnect();
      disconnect?.();
      controls.current = null;
    };
  }, [direct]);

  return (
    <div className="atelier" role="region" aria-label="Тетрадь с пометками" ref={book} data-state="loading">
      <div className="desk">
        <canvas ref={stage} aria-hidden="true" onClick={() => {
          if (book.current?.dataset.state === "closed") controls.current?.play(true);
        }} />
        <div className="book-form">{children}</div>
      </div>
      <div className="book-tools">
        <div className="book-colors" role="group" aria-label="Цвет обложки">
          {Object.entries(colors).map(([key, name]) => (
            <button type="button" key={key} aria-label={name} title={name} data-color={key}
              aria-pressed={key === "sage"} onClick={() => controls.current?.color(key)} />
          ))}
        </div>
        <button type="button" className="book-toggle btn primary" onClick={() => controls.current?.play(true)}>
          Открыть тетрадь
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h17m-7-7 7 7-7 7" /></svg>
        </button>
        <button type="button" className="book-link skip" onClick={() => controls.current?.skip()}>Сразу ко входу</button>
        <button type="button" className="book-link close" onClick={() => controls.current?.play(false)}>Закрыть тетрадь</button>
      </div>
      <Link href="/login" className="account-back">К списку кабинетов</Link>
    </div>
  );
}
