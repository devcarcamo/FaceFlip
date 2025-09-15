# Requirements Document

## Introduction

FaceFlip es una aplicación web de moda con IA que permite a los usuarios ver cómo les quedan prendas de tendencia sin probárselas físicamente. El proyecto ya tiene implementadas las funcionalidades core (captura de selfies, generación de looks con n8n/OpenAI, interface de swipe, base de datos, pagos con Stripe, y almacenamiento S3). 

Este documento define los requisitos para las funcionalidades **pendientes** que completarán el MVP y permitirán el lanzamiento comercial.

## Requirements

### Requirement 1

**User Story:** Como usuario, quiero un sistema de autenticación opcional que me permita guardar mis preferencias y historial de looks, para tener una experiencia personalizada sin perder mis favoritos.

#### Acceptance Criteria

1. WHEN el usuario accede por primera vez THEN el sistema SHALL permitir uso anónimo con sesión temporal
2. WHEN el usuario quiere guardar sus favoritos permanentemente THEN el sistema SHALL ofrecer registro con email
3. WHEN el usuario se registra THEN el sistema SHALL migrar sus datos de sesión anónima a su cuenta
4. WHEN el usuario inicia sesión THEN el sistema SHALL recuperar su historial de looks y preferencias
5. IF el usuario no se registra THEN el sistema SHALL mantener los datos solo durante la sesión actual

### Requirement 2

**User Story:** Como usuario registrado, quiero acceder a una suscripción Pro que elimine anuncios y me dé funcionalidades premium, para tener una experiencia mejorada por 9,99€/mes.

#### Acceptance Criteria

1. WHEN el usuario no es suscriptor Pro THEN el sistema SHALL mostrar anuncios no intrusivos entre swipes
2. WHEN el usuario accede a la página de checkout THEN el sistema SHALL mostrar los beneficios de la suscripción Pro
3. WHEN el usuario se suscribe a Pro THEN el sistema SHALL eliminar todos los anuncios
4. WHEN el usuario es Pro THEN el sistema SHALL permitir swipes ilimitados (vs 20 diarios para usuarios gratuitos)
5. WHEN el usuario es Pro THEN el sistema SHALL proporcionar acceso anticipado a nuevas tendencias
6. WHEN la suscripción Pro expira THEN el sistema SHALL revertir automáticamente a la experiencia gratuita

### Requirement 3

**User Story:** Como usuario, quiero poder comprar directamente los outfits que me gustan con enlaces de afiliados, para adquirir fácilmente las prendas desde la aplicación.

#### Acceptance Criteria

1. WHEN el usuario ve un outfit en el swipe THEN el sistema SHALL mostrar un botón de compra con precio estimado
2. WHEN el usuario hace clic en comprar THEN el sistema SHALL abrir el enlace de afiliado en una nueva pestaña
3. WHEN se genera una venta a través del enlace THEN el sistema SHALL recibir la comisión del partner
4. WHEN el usuario completa una compra THEN el sistema SHALL trackear la conversión para métricas
5. IF hay descuentos disponibles THEN el sistema SHALL mostrar el código de descuento aplicable

### Requirement 4

**User Story:** Como usuario, quiero crear y descargar collages con mis looks favoritos, para compartir mi estilo en redes sociales como TikTok e Instagram.

#### Acceptance Criteria

1. WHEN el usuario termina de hacer swipe THEN el sistema SHALL ofrecer crear un collage con sus favoritos
2. WHEN el usuario selecciona crear collage THEN el sistema SHALL generar una imagen combinada con sus looks favoritos
3. WHEN el collage está listo THEN el sistema SHALL permitir descarga en formato optimizado para redes sociales
4. IF el usuario es Pro THEN el sistema SHALL ofrecer plantillas premium sin marca de agua
5. WHEN el usuario descarga el collage THEN el sistema SHALL incluir discretamente el branding de FaceFlip

### Requirement 5

**User Story:** Como administrador del sistema, quiero un dashboard de analytics para monitorear métricas clave de negocio, para poder optimizar la conversión y el engagement de los usuarios.

#### Acceptance Criteria

1. WHEN un usuario realiza swipes THEN el sistema SHALL registrar métricas de engagement (swipes/día, tiempo por decisión)
2. WHEN un usuario hace like y compra THEN el sistema SHALL calcular y almacenar el ratio like→compra
3. WHEN se recopilan datos suficientes THEN el sistema SHALL mostrar métricas en un dashboard administrativo
4. WHEN accedo al dashboard THEN el sistema SHALL mostrar KPIs como MAU, conversión, churn rate, y revenue
5. WHEN las métricas indican problemas THEN el sistema SHALL proporcionar alertas y recomendaciones

### Requirement 6

**User Story:** Como usuario, quiero que el sistema funcione correctamente en producción con n8n y OpenAI, para tener una experiencia fluida al generar looks personalizados.

#### Acceptance Criteria

1. WHEN el usuario sube una imagen THEN el sistema SHALL procesar correctamente la llamada a n8n webhook
2. WHEN n8n recibe la imagen THEN el sistema SHALL generar 5 looks únicos usando OpenAI
3. WHEN OpenAI devuelve los looks THEN el sistema SHALL validar y formatear correctamente la respuesta
4. IF n8n o OpenAI fallan THEN el sistema SHALL mostrar looks de fallback para mantener la experiencia
5. WHEN el procesamiento es exitoso THEN el sistema SHALL almacenar los looks en la base de datos

### Requirement 7

**User Story:** Como usuario, quiero que mis datos se eliminen automáticamente según RGPD, para cumplir con las regulaciones de privacidad europeas.

#### Acceptance Criteria

1. WHEN subo una imagen THEN el sistema SHALL marcarla para eliminación automática en 24 horas
2. WHEN ejecuta el job de limpieza THEN el sistema SHALL eliminar imágenes expiradas de S3
3. WHEN elimina datos THEN el sistema SHALL registrar la operación en logs de auditoría
4. WHEN el usuario solicita eliminación inmediata THEN el sistema SHALL proporcionar esta opción
5. IF falla la eliminación automática THEN el sistema SHALL reintentar y alertar a los administradores

### Requirement 8

**User Story:** Como usuario móvil, quiero que la aplicación funcione perfectamente en mi smartphone, para poder usar FaceFlip desde cualquier lugar.

#### Acceptance Criteria

1. WHEN accedo desde móvil THEN el sistema SHALL mostrar una interfaz optimizada para pantallas pequeñas
2. WHEN uso gestos de swipe THEN el sistema SHALL responder de forma fluida y natural
3. WHEN tomo una selfie con la cámara móvil THEN el sistema SHALL capturar y procesar correctamente la imagen
4. WHEN la conexión es lenta THEN el sistema SHALL mostrar indicadores de carga apropiados
5. WHEN uso la app en modo offline THEN el sistema SHALL mostrar mensajes informativos sobre la conectividad