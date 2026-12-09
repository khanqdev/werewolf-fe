import { BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { RoleIcon } from '@/features/room/components/RoleBadge'
import { ROLES } from '@/features/room/lib/roles'
import { ROLE_CARD } from '../lib/role-cards'
import { TEAM } from '@/lib/constants'

const plain = (text: string) => text.replaceAll('**', '')

/** Short rules for newcomers (GAME_RULES §1, §3), open from the lobby or mid-game. */
export function RulesButton() {
  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" className="h-11" />}>
        <BookOpen aria-hidden /> <span className="hidden md:inline">Luật chơi</span>
      </DialogTrigger>
      <DialogContent className="max-h-[85svh] gap-5 overflow-y-auto rounded-card sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Luật chơi Ma sói</DialogTitle>
          <DialogDescription>
            Dân làng thắng khi loại hết Ma sói. Phe Sói thắng khi số Sói còn sống bằng hoặc nhiều
            hơn số người còn lại.
          </DialogDescription>
        </DialogHeader>

        <section aria-labelledby="rules-round" className="flex flex-col gap-2 text-sm">
          <h3 id="rules-round" className="font-display text-base font-semibold">
            Một ngày đêm trong làng
          </h3>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5">
            <li>
              <strong>Đêm:</strong> cả làng ngủ, mic tắt. Sói thức dậy chọn người để cắn, các vai có
              kỹ năng đêm hành động bí mật.
            </li>
            <li>
              <strong>Sáng:</strong> hệ thống báo ai đã chết và ai bị câm lặng trong ngày.
            </li>
            <li>
              <strong>Thảo luận:</strong> mọi người còn sống nói và chat để tìm ra Sói.
            </li>
            <li>
              <strong>Bỏ phiếu:</strong> ai nhiều phiếu nhất bị treo cổ. Hoà hoặc phiếu trắng nhiều
              nhất thì không ai bị treo. Rồi đêm mới bắt đầu.
            </li>
          </ol>
          <p className="text-muted-foreground">
            Vai của người chết giữ kín tới hết ván. Người đã bị loại vẫn xem tiếp và chat ở kênh
            khán giả.
          </p>
        </section>

        <section aria-labelledby="rules-roles" className="flex flex-col gap-3 text-sm">
          <h3 id="rules-roles" className="font-display text-base font-semibold">
            Các vai
          </h3>
          <ul className="flex flex-col gap-3">
            {ROLES.map(({ role, label, team }) => (
              <li key={role} className="flex gap-3">
                <RoleIcon
                  role={role}
                  className={
                    team === TEAM.WOLF
                      ? 'size-6 shrink-0 text-wolf'
                      : 'size-6 shrink-0 text-village'
                  }
                />
                <div>
                  <p className="font-medium">
                    {label}{' '}
                    <span className="font-normal text-muted-foreground">
                      ({team === TEAM.WOLF ? 'phe Sói' : 'phe Dân làng'})
                    </span>
                  </p>
                  <p className="text-muted-foreground">{plain(ROLE_CARD[role].night)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </DialogContent>
    </Dialog>
  )
}
