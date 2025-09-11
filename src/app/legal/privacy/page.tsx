'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ArrowLeft, Shield, Eye, Trash2, Database } from 'lucide-react'

export default function PrivacyPolicy() {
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
              <Shield className="w-6 h-6 mr-2 text-rose-500" />
              Política de Privacidad
            </CardTitle>
            <p className="text-gray-600">
              Última actualización: {new Date().toLocaleDateString('es-ES')}
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            <section>
              <h2 className="text-xl font-semibold mb-3">1. Información que Recopilamos</h2>
              <div className="space-y-3">
                <div className="flex items-start">
                  <Eye className="w-5 h-5 mr-2 text-rose-500 mt-0.5" />
                  <div>
                    <h3 className="font-medium">Imágenes y Datos Biométricos</h3>
                    <p className="text-gray-600 text-sm">
                      Recopilamos temporalmente tus selfies y datos biométricos asociados 
                      para generar looks de moda personalizados. Estos datos se eliminan 
                      automáticamente en 24 horas.
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start">
                  <Database className="w-5 h-5 mr-2 text-rose-500 mt-0.5" />
                  <div>
                    <h3 className="font-medium">Preferencias de Estilo</h3>
                    <p className="text-gray-600 text-sm">
                      Guardamos tus preferencias de estilo y los looks que te gustan 
                      para mejorar nuestras recomendaciones.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">2. Uso de tus Datos</h2>
              <p className="text-gray-600 mb-3">
                Utilizamos tus datos exclusivamente para:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600">
                <li>Generar looks de moda personalizados mediante IA</li>
                <li>Mejorar la precisión de nuestras recomendaciones</li>
                <li>Proporcionar una experiencia de usuario personalizada</li>
                <li>Cumplir con obligaciones legales y regulatorias</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3 flex items-center">
                <Trash2 className="w-5 h-5 mr-2 text-rose-500" />
                3. Retención y Eliminación de Datos
              </h2>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h4 className="font-medium text-yellow-800 mb-2">Política de 24 Horas (RGPD)</h4>
                <p className="text-yellow-700 text-sm">
                  Todos tus datos biométricos (imágenes faciales) se eliminan automáticamente 
                  a las 24 horas de su captura. Este proceso es irreversible y cumple con 
                  el Reglamento General de Protección de Datos (RGPD).
                </p>
              </div>
              <div className="mt-3 space-y-2 text-sm text-gray-600">
                <p><strong>Datos biométricos:</strong> Eliminados en 24 horas</p>
                <p><strong>Preferencias de estilo:</strong> Conservados hasta que solicites su eliminación</p>
                <p><strong>Historial de compras:</strong> Conservado por motivos fiscales y legales</p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">4. Tus Derechos</h2>
              <p className="text-gray-600 mb-3">
                Según el RGPD, tienes derecho a:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600">
                <li>Acceder a tus datos personales</li>
                <li>Rectificar datos inexactos</li>
                <li>Solicitar la eliminación de tus datos ("derecho al olvido")</li>
                <li>Limitar el procesamiento de tus datos</li>
                <li>Portabilidad de tus datos</li>
                <li>Oponerte al procesamiento de tus datos</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">5. Seguridad</h2>
              <p className="text-gray-600">
                Implementamos medidas de seguridad técnicas y organizativas adecuadas 
                para proteger tus datos contra acceso no autorizado, pérdida, destrucción 
                o daño. Esto incluye:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 mt-2">
                <li>Cifrado de datos en tránsito y en reposo</li>
                <li>Control de acceso estricto</li>
                <li>Auditorías de seguridad regulares</li>
                <li>Formación del personal en protección de datos</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">6. Contacto</h2>
              <p className="text-gray-600 mb-3">
                Si tienes preguntas sobre esta política de privacidad o quieres ejercer 
                tus derechos, contáctanos:
              </p>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm"><strong>Email:</strong> privacy@faceflip.app</p>
                <p className="text-sm"><strong>Dirección:</strong> [Tu dirección legal]</p>
                <p className="text-sm"><strong>Teléfono:</strong> [Tu número de teléfono]</p>
              </div>
            </section>

            <section className="border-t pt-6">
              <p className="text-sm text-gray-500 text-center">
                Esta política de privacidad se rige por las leyes de protección de datos 
                de la Unión Europea y cumple con el RGPD.
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}