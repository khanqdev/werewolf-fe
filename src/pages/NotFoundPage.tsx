import { CenteredMessage } from '@/components/centered-message'

export function NotFoundPage() {
  return (
    <CenteredMessage to="/" action="Về trang chủ">
      <h1 className="text-2xl font-bold">Không tìm thấy trang</h1>
    </CenteredMessage>
  )
}
