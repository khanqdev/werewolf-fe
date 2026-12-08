import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { logout } from '@/features/auth/api'
import { useAuthStore } from '@/features/auth/auth-store'
import { getMyRoom } from '@/features/room/api'
import { JoinRoomForm } from '@/features/room/components/JoinRoomForm'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'

export function HomePage() {
  const user = useAuthStore((s) => s.user)
  const myRoom = useQuery({
    queryKey: ['me', 'room', user?.id],
    queryFn: async () => (await getMyRoom()) ?? null,
    enabled: user !== null,
  })

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center justify-between p-4">
        <span className="font-display text-lg font-bold">Ma Sói</span>
        {user ? (
          <div className="flex items-center gap-3 text-sm">
            <span>{user.displayName}</span>
            <Button type="button" onClick={() => void logout()} variant="ghost" className="h-11">
              Đăng xuất
            </Button>
          </div>
        ) : (
          <Button render={<Link to="/login" />} variant="ghost" className="h-11">
            Đăng nhập
          </Button>
        )}
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
        <div className="text-center">
          <h1 className="font-display text-4xl font-bold">Làng dưới trăng</h1>
          <p className="text-muted-foreground">Chơi Ma sói qua voice với bạn bè</p>
        </div>
        {myRoom.data && (
          <Button
            render={<Link to={`/r/${myRoom.data.code}`} />}
            variant="secondary"
            className="h-11"
          >
            Quay lại phòng {myRoom.data.code}
          </Button>
        )}
        <JoinRoomForm />
        <p className="text-sm text-muted-foreground">hoặc</p>
        <Button render={<Link to="/new" />} variant="outline" size="lg" className="h-11">
          <Plus aria-hidden /> Tạo phòng mới
        </Button>
      </main>
    </div>
  )
}
