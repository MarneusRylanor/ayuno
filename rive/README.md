# Personajes animados con Rive

La app ya tiene los puntos de integración (`docs/js/ui/rive.js`). Mientras un personaje no esté en `manifest.json`, se ve su arte fijo (emoji o PNG) y no se descarga nada.

## Cómo añadir un personaje

1. Exporta el `.riv` desde Rive y ponlo aquí: `docs/rive/<clave>.riv`.
2. Añádelo a `manifest.json`:

```json
{
  "knight": { "src": "rive/knight.riv", "stateMachine": "Main" },
  "brasas": { "src": "rive/brasas.riv", "stateMachine": "Main" }
}
```

`artboard` es opcional (por defecto, el artboard principal).

## Claves (dónde aparece cada una)

| Clave | Personaje | Dónde |
|---|---|---|
| `knight` | Caballero de la Orden | Hojas del Alto Consejo y estandarte del Árbol |
| `brasas` | Mago de Brasas | Retrato del héroe en Reino |
| `alba` | Escudo del Alba | Retrato del héroe en Reino |
| `oraculo` | Oráculo | Retrato del héroe en Reino |
| `cazador` | Cazador | Retrato del héroe en Reino |

Las clases dobles usan la clave de la primera clase de la mezcla.

## Máquina de estados «Main»: entradas que la app usa

| Entrada | Tipo | Cuándo la activa la app |
|---|---|---|
| `fasting` | booleana | `true` mientras hay un ayuno en curso |
| `hit` | disparo | Al golpear al jefe (fin de un ayuno que hace daño) |
| `victory` | disparo | Jefe vencido o ayuno completado |
| `oath` | disparo | Al elegir clase o subir de rango (Consejo) |
| `cheer` | disparo | Al tocar el retrato |

Entradas que falten se ignoran. Sin ninguna entrada, el archivo se reproduce en bucle.

## Reglas

- Respetar `prefers-reduced-motion`: la app no hace autoplay en ese caso.
- Fondo transparente; lienzo cuadrado.
- Tamaño recomendado del archivo: < 300 KB por personaje.
