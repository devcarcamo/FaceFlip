import { NextResponse } from 'next/server'
import { removeAuthCookie } from '@/lib/auth'

export async function POST() {
  try {
    // Remove auth cookie
    await removeAuthCookie()

    return NextResponse.json({
      message: 'Sesión cerrada exitosamente'
    })

  } catch (error) {
    console.error('Logout error:', error)
    return NextResponse.json(
      { message: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}