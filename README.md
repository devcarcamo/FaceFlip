# FaceFlip Web MVP

Aplicación de moda con IA que genera looks personalizados a partir de selfies.

## 🚀 Características

- 📸 Captura de selfies con cámara web o upload
- 🤖 Generación de looks con IA (OpenAI + n8n)
- 👆 Interface Tinder-like para swiping
- 💳 Integración con Stripe para suscripciones
- 📱 Diseño responsive y mobile-first
- 🔒 Cumplimiento RGPD (borrado de datos en 24h)
- 🎨 Interfaz moderna con Tailwind CSS y shadcn/ui

## 🛠️ Stack Tecnológico

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, n8n (workflow automation)
- **Base de Datos**: SQLite con Prisma ORM
- **Almacenamiento**: AWS S3 (imágenes), Vercel KV (sesiones)
- **Automatización**: n8n self-hosted
- **Pagos**: Stripe
- **UI**: shadcn/ui, Framer Motion, Lucide React

## 📋 Requisitos Previos

- Node.js 18+
- npm o yarn
- Cuenta de AWS (opcional)
- n8n self-hosted
- Cuenta de Stripe (opcional)

## 🚀 Instalación y Configuración

### 1. Clonar el repositorio

```bash
git clone https://github.com/devcarcamo/FaceFlip.git
cd FaceFlip
```

### 2. Instalar dependencias

```bash
npm install --legacy-peer-deps
```

### 3. Configurar variables de entorno

```bash
cp .env.local.example .env.local
```

Edita el archivo `.env.local` con tus configuraciones:

```env
# Configuración de n8n (IMPORTANTE)
N8N_WEBHOOK_URL=http://localhost:5678/webhook/faceflip-generate/110bb724-cd3c-4dde-bdfe-9cb2a0f50d0b

# Configuración de OpenAI (para n8n)
OPENAI_API_KEY=sk_tu_key_de_openai

# Configuración de la base de datos
DATABASE_URL=file:./dev.db

# Opcional: AWS para almacenamiento de imágenes
AWS_ACCESS_KEY_ID=tu_key_de_aws
AWS_SECRET_ACCESS_KEY=tu_secret_de_aws
AWS_S3_TEMP_BUCKET=faceflip-temp
AWS_S3_ASSETS_BUCKET=faceflip-assets

# Opcional: Stripe para pagos
STRIPE_SECRET_KEY=sk_test_tu_key_de_stripe
STRIPE_PRICE_ID=price_tu_id_de_producto
```

### 4. Configurar la base de datos

```bash
npm run db:push
npm run db:generate
```

### 5. Iniciar n8n (self-hosted)

```bash
# En una terminal separada
npx n8n start
```

n8n debería iniciar en `http://localhost:5678`

### 6. Importar el workflow de n8n

1. Abre `http://localhost:5678` en tu navegador
2. Importa el workflow de FaceFlip
3. Asegúrate de que el workflow esté activado
4. Verifica la URL del webhook

### 7. Iniciar la aplicación

```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:3000`

## 🔧 Configuración de n8n

### Workflow Requerido

El workflow de n8n debe tener la siguiente estructura:

```
[Webhook] → [OpenAI] → [Code] → [Set] → [Respond to Webhook]
```

### Configuración del Webhook

- **Path**: `faceflip-generate`
- **Method**: POST
- **Response URL**: Dejar vacío para respuesta automática

### Configuración de OpenAI

- **Model**: `gpt-4`
- **System Prompt**:
  ```
  Eres un experto en moda. Genera exactamente 5 looks únicos basados en el género y temporada proporcionados. Devuelve ÚNICAMENTE un array JSON válido con esta estructura exacta: [{"id": "unique-id", "desc": "descripción del look", "keywords": "palabra1,palabra2", "commission": 0.08, "imageUrl": "https://via.placeholder.com/512x896/color1/color2?text=Look+1", "affiliateUrl": "https://example.com/product"}]. No incluyas ningún texto adicional, solo el JSON.
  ```

### Configuración del Nodo Code

```javascript
// Versión simplificada para testing
const looks = [
  {
    id: "look-1",
    desc: "Vestido floral verano",
    keywords: "vestido,floral,verano",
    commission: 0.10,
    imageUrl: "https://via.placeholder.com/512x896/ff00ff/ffffff?text=Vestido+Floral",
    affiliateUrl: "https://example.com/vestido"
  },
  // ... más looks
];

return looks;
```

### Configuración del Nodo Set

- **Variable Name**: `responseData`
- **Value**: `{{ $('Code').item.json }}`

### Configuración del Nodo Respond

- **Response Body**: `{{ $json.responseData }}`

## 📱 Uso de la Aplicación

### 1. Captura de Imagen

- Haz clic en "Iniciar Cámara" para usar la webcam
- O haz clic en "Subir Imagen" para seleccionar un archivo
- La imagen se procesará y se generarán looks personalizados

### 2. Swipe Interface

- Desliza las tarjetas a la izquierda (❌) o derecha (❤️)
- Usa los botones X y ❤️ para navegar
- Los looks que te gusten se guardarán automáticamente

### 3. Descargar Collage

- Después de ver todos los looks, puedes descargar un collage
- El collage incluirá tus looks favoritos

### 4. Suscripción Pro

- Accede a `/checkout` para suscribirte al plan Pro
- Beneficios: looks ilimitados, sin marca de agua, informes de tendencias

## 🏗️ Arquitectura

### Frontend (Next.js)

```
src/
├── app/
│   ├── page.tsx              # Página principal
│   ├── swipe/
│   │   └── page.tsx          # Interface de swipe
│   ├── checkout/
│   │   └── page.tsx          # Página de pago
│   ├── legal/
│   │   ├── privacy/
│   │   │   └── page.tsx      # Política de privacidad
│   │   └── terms/
│   │       └── page.tsx      # Términos y condiciones
│   └── api/
│       ├── generate/
│       │   └── route.ts      # Procesar imágenes y generar looks
│       ├── save/
│       │   └── route.ts      # Guardar items favoritos
│       ├── collage/
│       │   └── route.ts      # Generar collages
│       ├── cleanup/
│       │   └── route.ts      # Limpieza GDPR
│       └── stripe/
│           └── route.ts      # Integración Stripe
├── components/
│   ├── WebcamCapture.tsx    # Componente de cámara
│   ├── SwipeDeck.tsx        # Interface de swipe
│   └── AdSlot.tsx          # Anuncios
└── lib/
    ├── s3.ts               # Configuración AWS S3
    ├── db.ts               # Base de datos
    └── utils.ts             # Utilidades
```

### Backend (n8n Workflow)

```
Webhook → OpenAI → Code → Set → Respond to Webhook
```

## 🔄 Flujo de Datos

1. **Usuario sube imagen** → Next.js API
2. **Next.js llama a n8n webhook** con datos de usuario
3. **n8n procesa con OpenAI** → Genera looks
4. **n8n devuelve JSON** → Next.js guarda en KV
5. **Usuario accede a /swipe** → Obtiene looks desde KV
6. **Usuario interactúa** → Guarda favoritos en base de datos

## 🚀 Despliegue

### Vercel (Recomendado)

1. **Conectar repositorio a Vercel**
2. **Configurar variables de entorno**
3. **Desplegar automáticamente**

```bash
npm run build
vercel --prod
```

### Configuración de Variables en Vercel

```env
N8N_WEBHOOK_URL=https://tu-n8n.com/webhook/...
OPENAI_API_KEY=sk_...
DATABASE_URL=postgresql://...
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
STRIPE_SECRET_KEY=sk_test_...
```

## 🔒 Seguridad y Compliance

### RGPD Compliance

- ✅ Datos biométricos eliminados en 24 horas
- ✅ Consentimiento explícito del usuario
- ✅ Política de privacidad clara
- ✅ Derecho al olvido implementado

### Seguridad

- ✅ No almacenamiento de datos sensibles
- ✅ Validación de inputs
- ✅ Protección CSRF
- ✅ HTTPS obligatorio

## 📊 Monitoreo

### Desarrollo

- Console logging detallado
- Debug information en modo desarrollo
- Error handling con fallbacks

### Producción

- Vercel Analytics
- Log monitoring
- Error tracking (recomendado: Sentry)

## 🐛 Troubleshooting

### Problemas Comunes

1. **n8n no responde**
   - Verifica que n8n esté corriendo en `localhost:5678`
   - Verifica que el workflow esté activado
   - Revisa la URL del webhook

2. **Error de cámara**
   - Verifica permisos del navegador
   - Usa HTTPS en producción
   - Prueba con upload de archivos

3. **Error de build**
   ```bash
   npm install --legacy-peer-deps
   npm run build
   ```

4. **Error de base de datos**
   ```bash
   npm run db:push
   npm run db:generate
   ```

### Debug Mode

La aplicación incluye información de debug en modo desarrollo:

- Console logging detallado
- Debug panels con información de API
- Estado de n8n y variables de entorno

## 🤝 Contribuir

1. Fork del repositorio
2. Crear feature branch
3. Hacer commit de cambios
4. Push al branch
5. Crear Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT.

## 🙏 Agradecimientos

- Next.js team por el excelente framework
- n8n por la increíble plataforma de automatización
- shadcn/ui por los componentes UI
- OpenAI por la API de IA generativa