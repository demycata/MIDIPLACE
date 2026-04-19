# Guía Visual de Componentes - SynthStation Voicebox

## 🎨 Sistema de Colores

### Paleta Principal
```css
/* Backgrounds */
--bg: #0d0d0d           /* Negro base */
--surface: #1a1a1a      /* Superficies principales */
--surface-2: #222222    /* Superficies secundarias */
--surface-3: #2a2a2a    /* Superficies terciarias */

/* Borders */
--border: #333333           /* Bordes estándar */
--border-strong: #444444    /* Bordes enfatizados */
rgba(255,255,255,0.05)      /* Bordes sutiles (glassmorphism) */

/* Accent Colors */
--accent: #d4a574       /* Dorado principal */
--accent-dim: #b8905f   /* Dorado oscuro */
--accent-deep: #9d7a4a  /* Dorado profundo */
--gold-bright: #e8c79a  /* Dorado claro */

/* Text */
--text-primary: #f5f5f5     /* Texto principal */
--text-secondary: #a0a0a0   /* Texto secundario */
--text-muted: #666666       /* Texto desenfatizado */
```

### Efectos de Glow
```css
/* Glow Accent (Dorado) */
box-shadow: 
  0 0 0 1px rgba(212,165,116,0.3), 
  0 0 20px -4px rgba(212,165,116,0.25);

/* Glow Gold (Intenso) */
box-shadow: 
  0 0 0 1px rgba(212,165,116,0.35), 
  0 0 24px -4px rgba(212,165,116,0.3);

/* Card Shadow */
box-shadow: 
  0 2px 8px rgba(0,0,0,0.3), 
  0 1px 0 rgba(255,255,255,0.03) inset;

/* Card Hover */
box-shadow: 
  0 4px 16px rgba(0,0,0,0.4), 
  0 1px 0 rgba(255,255,255,0.05) inset;
```

## 📦 Componentes Principales

### 1. Sidebar
```
┌─────────────────────────┐
│ 🎤 SynthStation         │ ← Logo con gradiente dorado
│    AUDIO SUITE          │
├─────────────────────────┤
│                         │
│ ■ Dashboard            │ ← Item activo (dorado)
│ □ Marketplace          │
│ □ Mi Biblioteca        │
│ □ Ajustes & EQ         │
│                         │
├─────────────────────────┤
│ ● EN VIVO              │ ← Estado audio (pulsante)
│   Sistema activo        │
│                         │
│ 🎹 MIDI                │
│   2 dispositivos        │
└─────────────────────────┘

Características:
- Width: 256px (w-64)
- Background: black/40 con backdrop-blur
- Border-right: white/5
- Padding: 5 (logo), 3 (nav), 4 (footer)
- Estados hover: bg-white/5
- Estado activo: bg-gold/15 + border-gold/30
```

### 2. AudioPlayer (Inferior)
```
┌────────────────────────────────────────────────────────────┐
│ Plugin Name          ⟲  ◄◄  ▶  ►►  🔁  ▁▂▃▄▅▆▅▄▃▂▁  0:00/0:00  🔊 ──●─  │
│ 3 efectos activos                   (visualizador)                    │
└────────────────────────────────────────────────────────────┘

Secciones:
1. Info (w-48)
   - Nombre del plugin actual
   - Contador de efectos

2. Controles (flex center)
   - Shuffle, Prev, Play/Pause, Next, Repeat
   - Play button: w-10 h-10, bg-gold

3. Visualizador (flex-1)
   - 60 barras animadas
   - Color: gold/30
   - Animación basada en audio

4. Tiempo (w-[100px])
   - Formato: 0:00 / 0:00
   - Tabular nums

5. Volumen (w-32)
   - Icono + slider
   - Range input personalizado
```

### 3. PluginCard

#### Versión Completa
```
┌───────────────────────────────┐
│ 🔊         [DESTACADO]        │ ← Icono grande + badge
│                                │
│ British Stack Amp              │ ← Título (bold)
│ AMPLITUBE                      │ ← Vendor (uppercase)
│                                │
│ Simulación de amplificador     │ ← Descripción (2 líneas)
│ Marshall clásico con...        │
│                                │
│ [AMP] [DISTORTION]            │ ← Tags
│                                │
│ ★ 4.8        📥 2.4k          │ ← Rating + Downloads
│                                │
│ ┌──────────────────────────┐  │
│ │   Instalar Gratis        │  │ ← Botón con gradiente
│ └──────────────────────────┘  │
└───────────────────────────────┘

Hover State:
- Border: gold/30 (de white/5)
- Shadow: card-hover
- Transform: ninguno (solo brillo)
- Duración: 300ms
```

#### Versión Compacta
```
┌────────────────────────────────────┐
│ [🔊]  Plugin Name      [GRATIS]   │
│       Vendor Name                  │
└────────────────────────────────────┘

Layout: flex row
- Icon: 44px (w-11 h-11)
- Content: flex-1
- Badge: shrink-0
```

### 4. Buttons

#### Solid (Principal)
```css
.btn-solid {
  background: linear-gradient(to right, #d4a574, #e8c79a);
  color: #0d0d0d;
  font-weight: 700;
  padding: 8px 16px;
  border-radius: 8px;
  transition: all 300ms;
}
.btn-solid:hover {
  box-shadow: 0 0 0 1px rgba(212,165,116,0.35), 
              0 0 24px -4px rgba(212,165,116,0.3);
  transform: scale(1.02);
}
```

#### Outline (Secundario)
```css
.btn {
  background: rgba(26,26,26,0.6);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255,255,255,0.1);
  color: #f5f5f5;
  padding: 8px 16px;
}
.btn:hover {
  border-color: rgba(212,165,116,0.3);
  box-shadow: 0 0 20px -4px rgba(212,165,116,0.25);
}
```

#### Accent
```css
.btn-accent {
  background: rgba(212,165,116,0.15);
  border: 1px solid rgba(212,165,116,0.3);
  color: #d4a574;
}
.btn-accent:hover {
  background: rgba(212,165,116,0.25);
  border-color: rgba(212,165,116,0.5);
}
```

## 🎭 Estados Interactivos

### Card Hover
```
Normal → Hover
- border: white/5 → gold/30
- shadow: card → card-hover
- duration: 300ms
- timing: ease
```

### Button Press
```
Normal → Active
- transform: scale(1) → scale(0.98)
- opacity: 1 → 0.9
- duration: 100ms
```

### Navigation Active
```
Inactive → Active
- bg: transparent → gold/15
- text: text-secondary → gold
- border: transparent → gold/30
- shadow: none → glow-accent
```

## 📐 Espaciado y Tipografía

### Espaciado
```
Micro:   gap-1     (4px)
Small:   gap-2     (8px)
Medium:  gap-3     (12px)
Large:   gap-4     (16px)
XLarge:  gap-6     (24px)

Padding Cards:     p-6    (24px)
Padding Sections:  p-5    (20px)
Padding Compact:   p-4    (16px)
```

### Tipografía
```
Headings:
- H1: text-xl (20px) font-semibold
- Section: text-sm (14px) font-bold uppercase tracking-wide

Body:
- Normal: text-sm (14px) font-medium
- Small: text-xs (12px) font-medium
- Tiny: text-[11px] font-medium
- Micro: text-[10px] font-semibold uppercase

Monospace (valores):
- tabular-nums para cifras
- font-mono para códigos
```

### Font Weights
```
300 - Light      (raramente usado)
400 - Regular    (texto corrido)
500 - Medium     (default componentes)
600 - Semibold   (subtítulos)
700 - Bold       (títulos)
800 - Extrabold  (logos)
900 - Black      (énfasis máximo)
```

## 🔄 Animaciones

### Pulse (Audio activo)
```css
@keyframes pulse-soft {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
animation: pulse-soft 2.4s cubic-bezier(0.4, 0, 0.6, 1) infinite;
```

### Wave (Visualizador)
```css
@keyframes wave {
  0%, 100% { transform: scaleY(0.5); }
  50% { transform: scaleY(1); }
}
animation: wave 1.5s ease-in-out infinite;
```

### Gradient Shift (Fondo)
```css
@keyframes gradient-shift {
  0%, 100% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
}
background-size: 200% 200%;
animation: gradient-shift 8s ease infinite;
```

## 🎯 Casos de Uso

### Destacar un elemento importante
```tsx
<div className="bg-gold/10 border border-gold/30 shadow-glow-accent">
  {/* contenido */}
</div>
```

### Card interactiva
```tsx
<div className="card card-hover cursor-pointer">
  {/* contenido */}
</div>
```

### Badge de estado
```tsx
<span className="chip-gold">
  <CheckCircle2 size={11} />
  Premium
</span>
```

### Input de rango
```tsx
<input 
  type="range"
  className="flex-1 h-1 bg-white/10 rounded-full"
  /* estilos automáticos del CSS global */
/>
```

## 🎨 Mejores Prácticas

1. **Usa backdrop-blur con moderación**
   - Solo en superficies principales
   - Puede afectar performance

2. **Transiciones consistentes**
   - Siempre 300ms para hover
   - 100ms para press/active

3. **Jerarquía de color**
   - Dorado: acciones principales y elementos activos
   - White/5-10: bordes y separadores
   - Text-primary: contenido importante
   - Text-secondary: contenido secundario

4. **Espaciado respiratorio**
   - Mínimo gap-3 entre secciones
   - Padding generoso en cards (p-6)

5. **Accesibilidad**
   - Mantener contrast ratio ≥ 4.5:1
   - Focus visible en elementos interactivos
   - Tooltips para iconos solos

---

Esta guía debe ayudarte a mantener consistencia visual en todo el proyecto.
