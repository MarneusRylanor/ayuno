# Árbol de la Vela — 5 etapas

Ilustraciones generadas con Google Gemini (Nano Banana 3, cuenta del usuario), 2026-12-12. Mismo montículo y encuadre en todas, para que la etapa siguiente «crezca» en el mismo sitio.

| Índice TREE_STAGES | Etapa | Archivos |
|---|---|---|
| 0 | Semilla | tree-0-semilla-{512,256}.jpg |
| 1 | Brote | tree-1-brote-{512,256}.jpg |
| 2 | Árbol joven | tree-2-arbol-joven-{512,256}.jpg |
| 3 | Roble de la Vela | tree-3-roble-de-la-vela-{512,256}.jpg |
| 4 | Árbol Ancestral | tree-4-arbol-ancestral-{512,256}.jpg |

Fondo liso ~#0C0F18 (casi igual al fondo de la app #0B0D17); no se recortó porque el brillo se vería mal sin fondo. JPG calidad 88.
Las etapas 0 y 1 son pequeñas en la parte baja: a propósito, para que se note el crecimiento.

## Árbol vivo (capa animada)

Encima del arte (o del `.riv` de `docs/rive/arbol.riv`) va un lienzo propio: `docs/js/ui/tree-life.js`, lógica en `docs/js/core/tree-life.js`.

- **Late**: la semilla (o la base del tronco) palpita como corazón; más rápido durante el ayuno.
- **Fluye**: luz ámbar por las raíces hacia el corazón y savia menta tronco arriba hasta la copa.
- **Savia (0.15–1)**: sube con la constancia (racha de días, horas de hoy hasta 16 h, hábitos de hoy, racha de semanas). Un ayuno largo solo no la llena. Más savia = más raíces, más luz y más chispas.
- **Oleadas**: cada hora de ayuno (hasta 16 h, luego cada 2 h, nada desde 48 h), ayuno cumplido o registrado, hábito y descanso mandan una oleada al Árbol. Las no vistas se repiten al abrir Reino (máximo 5) con una línea «La savia fluye: …». Lo visto se guarda en `localStorage` `fastheim.tree.seen.v1` (aparte del estado de la app).
- Tocar el Árbol manda una oleada chica.
- `prefers-reduced-motion`: un cuadro fijo, sin oleadas; la línea de texto sí aparece.
- Coordenadas de cada etapa (base, copa, alcance de raíces): `TREE_ANCHORS`. Si cambia el arte, ajustarlas.
