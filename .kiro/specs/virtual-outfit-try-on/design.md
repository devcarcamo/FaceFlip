# Design Document

## Overview

Este documento describe el diseño técnico para completar las funcionalidades pendientes de FaceFlip. El proyecto ya cuenta con una base sólida implementada con Next.js 15, React 19, Prisma, AWS S3, Stripe, y n8n. El diseño se enfoca en añadir las funcionalidades faltantes manteniendo la arquitectura existente.

### Arquitectura Actual
- **Frontend**: Next.js 15 + React 19 + TypeScript + Tailwind CSS
- **Backend**: Next.js API Routes + n8n workflows
- **Base de Datos**: SQLite (desarrollo) → PostgreSQL (producción en Vercel)
- **Almacenamiento**: AWS S3 (imágenes) + Vercel KV (sesiones/cache)
- **Pagos**: Stripe (suscripciones)
- **IA**: OpenAI (vía n8n workflows)
- **Autenticación**: Actualmente solo sesiones anónimas

## Architecture

### Sistema de Autenticación Opcional

**Componentes Nuevos:**
- `AuthProvider` - Context provider para manejo de estado de autenticación
- `LoginModal` - Modal para login/registro
- `UserProfile` - Página de perfil de usuario
- Middleware de autenticación para rutas protegidas

**Flujo de Datos:**
```
Usuario Anónimo → Usa app → Quiere guardar favoritos → Modal de registro → 
Migra datos de sesión → Usuario registrado con historial
```

**Base de Datos:**
- Extender modelo `User` existente con campos opcionales
- Mantener compatibilidad con sesiones anónimas
- Migración automática de datos de sesión a cuenta de usuario

### Sistema de Suscripción Pro

**Componentes Existentes a Extender:**
- `SwipeDeck` - Añadir límites para usuarios gratuitos
- `AdSlot` - Componente de anuncios (ya parcialmente implementado)
- Stripe integration (ya existe, necesita completarse)

**Nuevos Componentes:**
- `SubscriptionStatus` - Mostrar estado de suscripción
- `PaywallModal` - Modal cuando se alcanza límite gratuito
- `ProBenefits` - Componente para mostrar beneficios Pro

**Lógica de Negocio:**
- Usuarios gratuitos: 20 swipes/día + anuncios
- Usuarios Pro: swipes ilimitados + sin anuncios + acceso anticipado
- Verificación de límites en cada swipe

### Enlaces de Afiliados y Monetización

**Componentes Nuevos:**
- `AffiliateTracker` - Servicio para trackear clicks y conversiones
- `PurchaseButton` - Botón de compra mejorado con tracking
- `ConversionAnalytics` - Dashboard de conversiones

**Integración:**
- Tracking de clicks en enlaces de afiliados
- Webhooks para recibir confirmaciones de compra
- Almacenamiento de métricas de conversión

### Sistema de Collages Mejorado

**Componentes Existentes a Mejorar:**
- `/api/collage` - Mejorar generación de collages
- Añadir plantillas premium para usuarios Pro

**Nuevos Componentes:**
- `CollageTemplates` - Selector de plantillas
- `SocialShareModal` - Modal para compartir en redes sociales
- `CollageCustomizer` - Editor básico de collages

**Funcionalidades:**
- Múltiples plantillas (básicas gratuitas, premium para Pro)
- Optimización para diferentes redes sociales
- Branding discreto de FaceFlip

## Components and Interfaces

### Autenticación

```typescript
interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name?: string) => Promise<void>
  logout: () => void
  migrateAnonymousSession: (sessionId: string) => Promise<void>
}

interface User {
  id: string
  email: string
  name?: string
  isPro: boolean
  proExpiresAt?: Date
  dailySwipes: number
  lastSwipeDate: Date
  createdAt: Date
}
```

### Suscripciones

```typescript
interface SubscriptionStatus {
  isPro: boolean
  expiresAt?: Date
  cancelAtPeriodEnd: boolean
  stripeSubscriptionId?: string
}

interface UsageLimits {
  dailySwipes: number
  maxDailySwipes: number
  canSwipe: boolean
  resetsAt: Date
}
```

### Analytics y Métricas

```typescript
interface UserMetrics {
  totalSwipes: number
  likesCount: number
  purchaseClicks: number
  conversions: number
  conversionRate: number
  avgDecisionTime: number
}

interface BusinessMetrics {
  dailyActiveUsers: number
  monthlyActiveUsers: number
  conversionRate: number
  revenue: number
  churnRate: number
  avgRevenuePerUser: number
}
```

## Data Models

### Extensiones al Schema Prisma Existente

```prisma
model User {
  // Campos existentes...
  
  // Nuevos campos para autenticación
  email     String?  @unique
  password  String?  // Hash bcrypt
  name      String?
  
  // Campos para suscripción Pro
  isPro           Boolean   @default(false)
  proExpiresAt    DateTime?
  stripeCustomerId String?
  
  // Campos para límites de uso
  dailySwipes     Int       @default(0)
  lastSwipeDate   DateTime  @default(now())
  
  // Nuevas relaciones
  affiliateClicks AffiliateClick[]
  conversions     Conversion[]
}

model AffiliateClick {
  id        String   @id @default(cuid())
  userId    String?
  sessionId String
  lookId    String
  clickedAt DateTime @default(now())
  ipAddress String?
  userAgent String?
  
  user      User?    @relation(fields: [userId], references: [id])
  look      Look     @relation(fields: [lookId], references: [id])
  
  @@map("affiliate_clicks")
}

model Conversion {
  id              String   @id @default(cuid())
  userId          String?
  affiliateClickId String
  amount          Float
  commission      Float
  convertedAt     DateTime @default(now())
  
  user            User?    @relation(fields: [userId], references: [id])
  
  @@map("conversions")
}

model UserMetrics {
  id              String   @id @default(cuid())
  userId          String   @unique
  totalSwipes     Int      @default(0)
  totalLikes      Int      @default(0)
  totalClicks     Int      @default(0)
  totalConversions Int     @default(0)
  avgDecisionTime Float    @default(0)
  updatedAt       DateTime @updatedAt
  
  user            User     @relation(fields: [userId], references: [id])
  
  @@map("user_metrics")
}
```

## Error Handling

### Estrategias de Manejo de Errores

**Autenticación:**
- Fallback a sesión anónima si falla el login
- Validación de email y contraseña en frontend y backend
- Rate limiting para intentos de login

**Suscripciones:**
- Manejo de webhooks de Stripe con reintentos
- Verificación de estado de suscripción en cada request crítico
- Fallback graceful cuando expira la suscripción

**n8n/OpenAI Integration:**
- Sistema de fallback con looks predefinidos
- Retry logic para llamadas fallidas
- Monitoring de health de n8n webhook

**Límites de Uso:**
- Reset automático de contadores diarios
- Verificación de límites antes de cada acción
- Mensajes claros cuando se alcanzan límites

### Códigos de Error Estandarizados

```typescript
enum ErrorCodes {
  // Autenticación
  INVALID_CREDENTIALS = 'AUTH_001',
  EMAIL_ALREADY_EXISTS = 'AUTH_002',
  SESSION_EXPIRED = 'AUTH_003',
  
  // Suscripciones
  SUBSCRIPTION_EXPIRED = 'SUB_001',
  PAYMENT_FAILED = 'SUB_002',
  
  // Límites de uso
  DAILY_LIMIT_REACHED = 'LIMIT_001',
  RATE_LIMIT_EXCEEDED = 'LIMIT_002',
  
  // Servicios externos
  N8N_UNAVAILABLE = 'EXT_001',
  OPENAI_ERROR = 'EXT_002',
  S3_UPLOAD_FAILED = 'EXT_003'
}
```

## Testing Strategy

### Pruebas Unitarias
- Componentes de autenticación con diferentes estados
- Lógica de límites de suscripción
- Funciones de tracking de afiliados
- Generación de collages

### Pruebas de Integración
- Flujo completo de registro y migración de sesión
- Proceso de suscripción con Stripe
- Integración con n8n webhooks
- Cleanup automático de datos RGPD

### Pruebas E2E
- Flujo completo de usuario: registro → swipe → compra
- Experiencia de usuario Pro vs gratuito
- Funcionalidad de collages y compartir
- Responsive design en móviles

### Pruebas de Carga
- Límites de swipes concurrentes
- Performance de generación de collages
- Capacidad de n8n webhook bajo carga

## Performance Considerations

### Optimizaciones Frontend
- Lazy loading de componentes de autenticación
- Caching de estado de suscripción
- Optimización de imágenes en collages
- Service Worker para funcionalidad offline básica

### Optimizaciones Backend
- Caching de verificaciones de suscripción
- Batch processing para métricas
- Optimización de queries de Prisma
- CDN para assets estáticos

### Monitoring y Alertas
- Métricas de performance de n8n
- Alertas por fallos en cleanup RGPD
- Monitoring de conversión de afiliados
- Dashboards de métricas de negocio

## Security Considerations

### Autenticación y Autorización
- Hash de contraseñas con bcrypt
- JWT tokens con expiración corta
- Rate limiting en endpoints de autenticación
- Validación de permisos en cada request

### Protección de Datos
- Encriptación de datos sensibles en base de datos
- Logs de auditoría para acceso a datos personales
- Implementación completa de RGPD
- Anonimización de métricas

### Seguridad de Pagos
- Validación de webhooks de Stripe
- No almacenamiento de datos de tarjetas
- Logs de transacciones para auditoría
- Manejo seguro de tokens de Stripe

## Deployment Strategy

### Vercel Deployment Considerations

**Base de Datos:**
- SQLite funciona en Vercel pero con limitaciones (read-only en serverless)
- Recomendación: migrar a PostgreSQL (Vercel Postgres o Supabase)
- Prisma es totalmente compatible con Vercel

**Almacenamiento de Sesiones:**
- Reemplazar mockKV con Vercel KV (Redis)
- Configuración automática en Vercel dashboard
- Compatible con el código existente

**Variables de Entorno:**
- Configurar en Vercel dashboard todas las variables necesarias
- Separar configuración staging/production
- Secrets management integrado

**n8n Integration:**
- n8n debe estar desplegado externamente (Railway, DigitalOcean, etc.)
- Webhook URLs deben ser accesibles públicamente
- Configurar CORS apropiadamente

### Staging Environment
- Preview deployments automáticos en Vercel
- n8n staging con workflows de prueba
- Stripe en modo test
- Base de datos de staging separada

### Production Deployment
- Automatic deployments desde main branch
- Edge functions para mejor performance global
- Vercel Analytics integrado
- Rollback con un click en Vercel dashboard

### Monitoring
- Error tracking con Sentry (recomendado)
- Performance monitoring
- Business metrics dashboard
- Alertas automáticas por fallos críticos
## Ver
cel-Specific Implementation Notes

### Database Migration Strategy
```typescript
// Desarrollo: SQLite local
DATABASE_URL="file:./dev.db"

// Producción: Vercel Postgres
DATABASE_URL="postgres://user:pass@host:5432/db?sslmode=require"
```

### KV Storage Migration
```typescript
// Reemplazar mockKV con Vercel KV
import { kv } from '@vercel/kv'

export const kvStore = {
  async hset(key: string, value: any) {
    return await kv.hset(key, value)
  },
  
  async hget(key: string) {
    return await kv.hget(key)
  },
  
  // ... otros métodos
}
```

### Environment Variables for Vercel
```bash
# Vercel Production
N8N_WEBHOOK_URL=https://your-n8n-instance.com/webhook/...
DATABASE_URL=postgres://...
VERCEL_KV_URL=redis://...
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
STRIPE_SECRET_KEY=sk_live_...
STRIPE_PRICE_ID=price_...

# Vercel Preview (Staging)
N8N_WEBHOOK_URL=https://staging-n8n.com/webhook/...
DATABASE_URL=postgres://staging...
STRIPE_SECRET_KEY=sk_test_...
```

### Serverless Function Considerations
- Funciones API optimizadas para cold starts
- Conexiones de base de datos con pooling
- Timeouts apropiados para n8n webhooks
- Edge functions para endpoints de alta frecuencia

### Static Assets and CDN
- Imágenes de collages servidas desde Vercel CDN
- Optimización automática de imágenes
- Caching headers apropiados para assets estáticos