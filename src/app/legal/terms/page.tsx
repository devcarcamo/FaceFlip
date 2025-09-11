'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ArrowLeft, FileText, CreditCard, Shield, Users } from 'lucide-react'

export default function TermsAndConditions() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 to-pink-50">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="flex items-center mb-8">
          <Button 
            variant="ghost" 
            onClick={() => window.location.href = '/'}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl flex items-center">
              <FileText className="w-6 h-6 mr-2 text-rose-500" />
              Términos y Condiciones
            </CardTitle>
            <p className="text-gray-600">
              Última actualización: {new Date().toLocaleDateString('es-ES')}
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            <section>
              <h2 className="text-xl font-semibold mb-3">1. Aceptación de los Términos</h2>
              <p className="text-gray-600">
                Al acceder y utilizar FaceFlip ("el Servicio"), aceptas cumplir con estos 
                Términos y Condiciones. Si no estás de acuerdo con alguna parte de estos 
                términos, no podrás utilizar nuestro Servicio.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">2. Descripción del Servicio</h2>
              <p className="text-gray-600 mb-3">
                FaceFlip es un servicio de inteligencia artificial que:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600">
                <li>Genera looks de moda personalizados a partir de tus selfies</li>
                <li>Proporciona una interfaz de swipe para seleccionar tus preferencias</li>
                <li>Ofrece opciones de compra a través de enlaces de afiliados</li>
                <li>Permite descargar collages con tus looks favoritos</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 flex items-center">
                <Shield className="w-5 h-5 mr-2 text-rose-500" />
                3. Responsabilidades del Usuario
              </h2>
              <div className="space-y-2 text-gray-600">
                <p>Al utilizar FaceFlip, te comprometes a:</p>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>Proporcionar información veraz y actualizada</li>
                  <li>No subir imágenes inapropiadas, ofensivas o ilegales</li>
                  <li>Respetar los derechos de propiedad intelectual</li>
                  <li>No utilizar el servicio para fines fraudulentos o ilegales</li>
                  <li>Tener al menos 18 años de edad o contar con permiso parental</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 flex items-center">
                <CreditCard className="w-5 h-5 mr-2 text-rose-500" />
                4. Pagos y Suscripciones
              </h2>
              <div className="space-y-3 text-gray-600">
                <p>
                  <strong>Plan Gratis:</strong> Puedes utilizar FaceFlip de forma gratuita 
                  con ciertas limitaciones (5 looks por sesión, marca de agua).
                </p>
                <p>
                  <strong>Plan Pro (€9.99/mes):</strong> Ofrece acceso ilimitado, sin marca 
                  de agua y características adicionales. Las suscripciones se renuevan 
                  automáticamente hasta que canceles.
                </p>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-medium text-blue-800 mb-2">Política de Reembolso</h4>
                  <p className="text-blue-700 text-sm">
                    Puedes cancelar tu suscripción en cualquier momento. No ofrecemos 
                    reembolsos por períodos ya facturados, pero podrás seguir utilizando 
                    el servicio hasta el final del período facturado.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">5. Propiedad Intelectual</h2>
              <div className="space-y-2 text-gray-600">
                <p>
                  <strong>Derechos de FaceFlip:</strong> Todos los derechos de propiedad 
                  intelectual del Servicio y su contenido son propiedad de FaceFlip o 
                  sus licenciantes.
                </p>
                <p>
                  <strong>Derechos del Usuario:</strong> Al subir imágenes, nos concedes 
                  una licencia limitada para utilizarlas exclusivamente para proporcionarte 
                  el Servicio. Tus datos biométricos se eliminan en 24 horas según nuestra 
                  política de privacidad.
                </p>
                <p>
                  <strong>Contenido Generado:</strong> Los looks generados por nuestra IA 
                  son para tu uso personal. No puedes comercializarlos o distribuirlos 
                  sin autorización.
                </p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 flex items-center">
                <Users className="w-5 h-5 mr-2 text-rose-500" />
                6. Enlaces de Afiliados
              </h2>
              <p className="text-gray-600 mb-3">
                FaceFlip participa en programas de afiliados y puede recibir comisiones 
                por compras realizadas a través de nuestros enlaces:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600">
                <li>SheIn: 8-12% de comisión</li>
                <li>Amazon: 4% de comisión</li>
                <li>Otros socios comerciales</li>
              </ul>
              <p className="text-gray-600 mt-2">
                Esto no afecta el precio que pagas y nos ayuda a mantener el servicio gratuito.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">7. Limitación de Responsabilidad</h2>
              <p className="text-gray-600 mb-3">
                FaceFlip no se responsabiliza por:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600">
                <li>La precisión de los looks generados por IA</li>
                <li>La disponibilidad o calidad de productos de terceros</li>
                <li>Daños indirectos, incidentales o consecuentes</li>
                <li>Pérdidas de beneficios o datos</li>
              </ul>
              <p className="text-gray-600 mt-2">
                El Servicio se proporciona "tal cual" sin garantías de ningún tipo.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">8. Modificaciones del Servicio</h2>
              <p className="text-gray-600">
                Nos reservamos el derecho de modificar, suspender o discontinuar el 
                Servicio en cualquier momento. Notificaremos a los usuarios sobre 
                cambios significativos con al menos 30 días de antelación.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">9. Terminación</h2>
              <p className="text-gray-600">
                Podemos terminar o suspender tu cuenta inmediatamente por:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600">
                <li>Violación de estos términos</li>
                <li>Uso fraudulento del servicio</li>
                <li>Actividad ilegal o perjudicial</li>
                <li>Inactividad prolongada (más de 12 meses)</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">10. Ley Aplicable</h2>
              <p className="text-gray-600">
                Estos términos se rigen por las leyes de España y la Unión Europea. 
                Cualquier disputa se resolverá en los tribunales de [Tu ciudad/provincia].
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">11. Contacto</h2>
              <p className="text-gray-600 mb-3">
                Para preguntas sobre estos términos, contáctanos:
              </p>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm"><strong>Email:</strong> legal@faceflip.app</p>
                <p className="text-sm"><strong>Dirección:</strong> [Tu dirección legal]</p>
                <p className="text-sm"><strong>Teléfono:</strong> [Tu número de teléfono]</p>
              </div>
            </section>

            <section className="border-t pt-6">
              <p className="text-sm text-gray-500 text-center">
                Al utilizar FaceFlip, reconoces que has leído, entendido y aceptado 
                estos Términos y Condiciones y nuestra Política de Privacidad.
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}