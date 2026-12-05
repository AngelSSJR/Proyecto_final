# Recursos gráficos de BATTLE WORLDS

Este directorio prepara la integración de arte original aprobado. No contiene ni sustituye arte canónico. Los recursos de `src/assets/` y `public/` existentes no se movieron ni duplicaron.

## Inventario esperado

- `branding/`: logo oficial BATTLE WORLDS, variantes horizontal/compacta, versiones para fondo oscuro y claro y, si se aprueba, símbolo independiente.
- `characters/`: Ryuken y Zelaya con sus diseños canónicos aprobados; después, los cinco personajes restantes. Para interfaz, retratos y renders 2D con transparencia. Para animación de juego, sprites o atlas con metadatos aprobados.
- `environments/`: fortaleza del Mundo Oscuro y fondos cinematográficos; posteriormente, fondos y escenarios de los cinco mundos. Se pueden separar planos de fondo, medio y primer plano cuando el diseño lo requiera.
- `ui/`: iconos e ilustraciones originales de interfaz aprobados. No incluir controles ni recursos genéricos del scaffold.
- `vfx/`: secuencias, spritesheets o atlas transparentes para fuego, humo, cenizas, energía y otros efectos visuales aprobados.

## Formatos y transparencia

- **Logo e iconos:** SVG optimizado como fuente vectorial cuando el contenido sea vectorial; PNG transparente como alternativa rasterizada. Evitar fondos opacos en variantes destinadas a superposición.
- **Personajes y elementos superpuestos:** PNG o WebP con canal alfa. Conservar un máster sin pérdida; usar una variante comprimida para distribución solo después de revisar bordes, color y transparencia.
- **Fondos:** WebP o AVIF para imágenes estáticas opacas; PNG cuando se necesite transparencia o el formato con pérdida produzca artefactos visibles. Mantener el máster de producción fuera del bundle si no se publica en la aplicación.
- **Animación para Phaser:** atlas de textura PNG más JSON de frames, o secuencias PNG transparentes si el atlas no es adecuado. Elegir el formato final según compatibilidad del loader y pruebas reales en navegador.
- No convertir ni recomprimir los originales aprobados sin conservar el máster y validar visualmente el resultado.

## Dimensiones recomendadas

Son objetivos de producción, no dimensiones rígidas. El arte final debe conservar su relación de aspecto y ajustarse al encuadre real de cada pantalla.

- **Logo:** SVG escalable; para raster, ancho de 1600–2400 px o superior si el máster lo requiere.
- **Personajes de cuerpo completo:** altura de 1600–2400 px en el máster con transparencia y margen de recorte; exportar variantes según el tamaño de presentación. Los sprites de combate deben respetar una cuadrícula y tamaño de frame acordados antes de producir el atlas.
- **Retratos:** lado mayor de 1024–1600 px para máster y recortes dedicados si se necesitan varios encuadres.
- **Fondos cinematográficos 16:9:** mínimo recomendado 2560 × 1440 px; máster 3840 × 2160 px cuando el origen lo permita. Preparar recortes o zonas seguras para pantallas altas y móviles; no estirar el arte.
- **Iconos de interfaz:** SVG o PNG de 64–256 px según el uso; conservar un vector maestro cuando aplique.
- **VFX:** atlas o secuencia con resolución suficiente para su tamaño máximo de pantalla, canales alfa limpios y dimensiones por frame uniformes. Definir escala y número de frames junto con la integración.

## Convención de nombres

Usar minúsculas ASCII, guiones, identificador canónico y versión aprobada. Evitar espacios, tildes, nombres temporales como `final-final` y duplicados con sufijos ambiguos.

Formato sugerido:

`<tipo>-<id-canónico>-<uso>-v<NN>-<ancho>x<alto>.<ext>`

Ejemplos de nomenclatura, no de recursos ya existentes:

- `brand-battle-worlds-logo-horizontal-v01.svg`
- `char-ryuken-fullbody-v01-1600x2400.webp`
- `char-zelaya-portrait-v01-1200x1600.png`
- `env-dark-world-fortress-bg-v01-2560x1440.webp`
- `vfx-energy-red-atlas-v01.png` y `vfx-energy-red-atlas-v01.json`

Registrar en la revisión del asset su autoría/licencia, versión aprobada, dimensiones, transparencia, propósito, punto de anclaje si aplica y pantallas consumidoras. No cambiar nombres ni diseños canónicos sin aprobación.

## Integración prevista

### Introducción y bienvenida (HTML/CSS)

Los montajes actuales ya declaran estos espacios:

- `data-art-slot="dark-world-fortress"`
- `data-art-slot="ryuken-canonical-art"`
- `data-art-slot="zelaya-canonical-art"`

Actualmente son marcadores; las formas visibles se construyen con CSS y no cargan imágenes. Una futura integración puede asignar URLs locales a `<img>`/`srcset` desde esos montajes o aplicar `background-image` al slot, conservando un fallback CSS, proporciones y `object-fit: contain` para personajes. El fondo debe usar `cover` solo si el encuadre aprobado tolera recorte. Gestionar `load`/`error` sin bloquear navegación y usar `alt` apropiado para arte informativo; capas decorativas deben ser ignoradas por lectores de pantalla.

### Menú, autenticación y Phaser

Los recursos públicos se sirven desde la raíz de Vite, por ejemplo `/assets/branding/...`; no se debe anteponer `/public`. No se debe copiar el mismo archivo entre `public/assets` y `src/assets`. En módulos HTML, la carga puede diferirse hasta montar la pantalla. Para Phaser, el loader de la escena que consuma el recurso deberá recibir una ruta pública local y cargar texturas/atlas solo cuando corresponda. Esta fase no cambia escenas, montajes, estilos ni loaders.

Priorizar carga inmediata solo para el logo o fondo visible al entrar; diferir catálogos y escenarios fuera de pantalla. Comprobar peso, dimensiones, nitidez en DPR alto, recorte responsive, accesibilidad, fallback ante 404 y ausencia de solicitudes duplicadas antes de aprobar cada integración.

## Estado actual

Este README y los directorios son únicamente una estructura de preparación. El arte oficial del logo, Ryuken, Zelaya, la fortaleza y los demás recursos descritos todavía debe ser entregado y aprobado. No se deben rellenar estos directorios con imágenes genéricas ni placeholders que parezcan arte final.

## Rutas canónicas de integración — Fase 8.2

Los siguientes nombres y rutas quedan reservados para la primera versión aprobada de los recursos. Las rutas físicas son relativas a `public/assets/`; sus URLs públicas en Vite comienzan por `/assets/`.

| Recurso | Ruta física | URL pública | Formato, transparencia y dimensión objetivo |
|---|---|---|---|
| Logo oficial BATTLE WORLDS | `branding/brand-battle-worlds-logo-horizontal-v01.svg` | `/assets/branding/brand-battle-worlds-logo-horizontal-v01.svg` | SVG vectorial, sin dimensión raster fija. Debe conservar transparencia alrededor del logotipo para superponerlo sobre fondos oscuros. |
| Fortaleza cinematográfica | `environments/env-dark-world-fortress-bg-v01-2560x1440.webp` | `/assets/environments/env-dark-world-fortress-bg-v01-2560x1440.webp` | WebP panorámico opaco, objetivo 2560 × 1440 px (16:9). Debe reservar zonas seguras para recortes en móvil. |
| Ryuken | `characters/char-ryuken-fullbody-v01-1600x2400.png` | `/assets/characters/char-ryuken-fullbody-v01-1600x2400.png` | PNG de cuerpo completo con canal alfa, objetivo 1600 × 2400 px. |
| Zelaya | `characters/char-zelaya-fullbody-v01-1600x2400.png` | `/assets/characters/char-zelaya-fullbody-v01-1600x2400.png` | PNG de cuerpo completo con canal alfa, objetivo 1600 × 2400 px. |

Los nombres no significan que los archivos ya existan ni que el arte esté aprobado. No crear archivos vacíos o sustitutos con estas rutas. Mantener la versión `v01` vinculada al recurso original aprobado y actualizarla solo mediante una nueva revisión explícita.

### Wrappers actuales

- **Logo:** en la introducción, el wrapper existente es `.cinematic-intro__brand`; en bienvenida son `.welcome__brand` y el título `.welcome__title`. Ninguno tiene actualmente un `data-art-slot` para el logo. El arte futuro sustituirá el tratamiento tipográfico provisional dentro de estos wrappers, conservando la aparición animada ya definida.
- **Fortaleza:** la introducción y bienvenida comparten el atributo `[data-art-slot="dark-world-fortress"]`, aplicado a `.cinematic-intro__fortress` y `.welcome__fortress`, respectivamente. Una única URL pública debe utilizarse desde ambas pantallas.
- **Ryuken:** `[data-art-slot="ryuken-canonical-art"]`, montado en `.cinematic-intro__character--ryuken` y `.welcome__character--ryuken`.
- **Zelaya:** `[data-art-slot="zelaya-canonical-art"]`, montado en `.cinematic-intro__character--zelaya` y `.welcome__character--zelaya`.

Los wrappers de personajes actualmente contienen texto y capas de energía CSS, no elementos `<img>`. Al implementar los recursos se añadirá o configurará el elemento de imagen dentro de esos wrappers; no se cambiarán sus nombres canónicos. Las imágenes de personajes deben mantener proporción, usar ajuste equivalente a `contain` y preservar el canal alfa para que no cubran las energías o el fondo. Las capas decorativas deben permanecer fuera del árbol accesible; el arte con información debe tener texto alternativo apropiado.

### Fortaleza: máscara, pseudo-elementos y composición

Antes de integrar el WebP definitivo es obligatorio revisar el `clip-path` provisional de `.cinematic-intro__fortress` en `src/ui/presentation/cinematic-intro.css` y de `.welcome__fortress` en `src/ui/welcome/welcome.css`. Esa máscara actual recorta el elemento con una silueta geométrica CSS y también recortaría la pintura panorámica. No conservarla sobre el fondo final salvo que el arte aprobado se haya compuesto deliberadamente para ese recorte.

También deben revisarse `::before` y `::after` de ambos selectores: actualmente dibujan detalles arquitectónicos y líneas rojas/doradas encima de la forma provisional. Se mantendrán solo si no duplican ni tapan detalles del matte painting. El reemplazo debe conservar las transiciones de aparición de la fortaleza y el movimiento de cámara existente en `.cinematic-intro__camera` y `.welcome__backdrop`.

### Reutilización y adaptación responsive

Usar las mismas URLs públicas del logo, fortaleza, Ryuken y Zelaya en introducción y bienvenida; no copiar los archivos entre carpetas ni crear variantes duplicadas para cada pantalla. La secuencia usa la introducción antes de la bienvenida, por lo que el navegador puede reutilizar la caché HTTP. Si posteriormente se incorpora un cargador compartido, debe conservar una sola entrada por URL.

La introducción adapta sus elementos con `@media (max-width: 680px)` y con `@media (max-height: 520px) and (min-width: 681px)`. Bienvenida utiliza `@media (max-width: 700px)` y `@media (max-height: 600px) and (min-width: 701px)`. El logo debe escalar por ancho sin deformación; los personajes deben conservar el cuerpo completo dentro del encuadre y la fortaleza debe usar un recorte responsive que respete las zonas seguras del arte. No estirar imágenes para llenar el viewport. Las animaciones existentes y las reglas `prefers-reduced-motion` deben seguir aplicándose a los mismos wrappers.

Las rutas, wrappers y recomendaciones de esta sección documentan la integración prevista; no añaden carga de imágenes ni modifican HTML, TypeScript, CSS o escenas Phaser.
