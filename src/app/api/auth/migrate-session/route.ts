import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    const { sessionId } = await request.json()

    if (!sessionId) {
      return NextResponse.json(
        { message: 'Session ID es requerido' },
        { status: 400 }
      )
    }

    // Get current authenticated user
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json(
        { message: 'Usuario no autenticado' },
        { status: 401 }
      )
    }

    // Find the anonymous session
    const session = await db.session.findUnique({
      where: { uid: sessionId },
      include: {
        looks: true,
        likes: true
      }
    })

    if (!session) {
      return NextResponse.json(
        { message: 'Sesión no encontrada' },
        { status: 404 }
      )
    }

    // If session is already associated with a user, don't migrate
    if (session.userId) {
      return NextResponse.json(
        { message: 'La sesión ya está asociada a un usuario' },
        { status: 400 }
      )
    }

    // Start transaction to migrate data
    await db.$transaction(async (tx) => {
      // Update session to associate with user
      await tx.session.update({
        where: { id: session.id },
        data: { userId: user.id }
      })

      // Update likes to associate with user
      await tx.like.updateMany({
        where: { sessionId: session.id },
        data: { userId: user.id }
      })

      // Update affiliate clicks to associate with user
      await tx.affiliateClick.updateMany({
        where: { sessionId: session.id },
        data: { userId: user.id }
      })
    })

    return NextResponse.json({
      message: 'Sesión migrada exitosamente',
      migratedData: {
        looks: session.looks.length,
        likes: session.likes.length
      }
    })

  } catch (error) {
    console.error('Session migration error:', error)
    return NextResponse.json(
      { message: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}