import { GoogleLogin, useGoogleOAuth } from '@react-oauth/google'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'
import { loginWithGoogle } from '../api'
import { ERROR_CODE } from '@/lib/constants'

const MOCK_SUB_KEY = 'werewolf-mock-google-sub'

/** BE mock token `mock:<sub>:<displayName>`; the sub is kept per browser so it stays the same user. */
function mockGoogleToken() {
  let sub = localStorage.getItem(MOCK_SUB_KEY)
  if (!sub) {
    sub = crypto.randomUUID().slice(0, 8)
    localStorage.setItem(MOCK_SUB_KEY, sub)
  }
  return `mock:${sub}:Google ${sub.slice(0, 4)}`
}

const GOOGLE_REFUSED =
  'Google chưa cho đăng nhập: cửa sổ Google bị đóng hoặc bị trình duyệt chặn. Cho phép cửa sổ bật lên rồi thử lại, hoặc chơi với tư cách khách.'

function backendMessage(error: Error) {
  if (error instanceof ApiError && error.code === ERROR_CODE.INVALID_GOOGLE_TOKEN)
    return 'Máy chủ không chấp nhận tài khoản Google này. Đăng nhập Google lại, hoặc chơi với tư cách khách.'
  return 'Không đăng nhập được với Google. Thử lại sau nhé.'
}

/** Google's standard "G" mark (brand guidelines: keep its four colours, never recolour). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}

const googleButtonClass = 'h-11 w-full gap-3 text-base'

/**
 * Our own Google button look with Google's real (GIS) button laid invisibly on top:
 * the click lands on Google's iframe, so we still get an ID token. Needs GoogleOAuthProvider (App).
 */
function RealGoogleButton({
  autoPrompt,
  pending,
  onCredential,
  onGoogleError,
}: {
  autoPrompt: boolean
  pending: boolean
  onCredential: (idToken: string) => void
  onGoogleError: () => void
}) {
  const { scriptLoadedSuccessfully } = useGoogleOAuth()
  return (
    <div className="flex flex-col gap-2">
      {/* Hover and keyboard focus land on Google's iframe; the wrapper mirrors them. */}
      <div
        className={cn(
          'group relative overflow-hidden rounded-md focus-within:ring-[3px] focus-within:ring-ring/50',
          (!scriptLoadedSuccessfully || pending) && 'opacity-50',
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            buttonVariants({ variant: 'outline' }),
            googleButtonClass,
            'group-hover:bg-accent group-hover:text-accent-foreground dark:group-hover:bg-input/50',
          )}
        >
          <GoogleLogo />
          {pending ? 'Đang đăng nhập…' : 'Đăng nhập với Google'}
        </div>
        {scriptLoadedSuccessfully && !pending && (
          // Google's button is 40px tall and at most 400px wide: scale it past our 44px box and clip.
          <div className="absolute inset-0 flex scale-125 items-center justify-center opacity-0">
            <GoogleLogin
              useOneTap={autoPrompt}
              size="large"
              width="400"
              onSuccess={({ credential }) => {
                if (credential) onCredential(credential)
                else onGoogleError()
              }}
              onError={onGoogleError}
            />
          </div>
        )}
      </div>
      {!scriptLoadedSuccessfully && (
        // shortcut: the provider gives no "script failed" state here, so the hint covers slow and blocked loads alike.
        <p role="status" className="text-center text-sm text-muted-foreground">
          Đang tải đăng nhập Google… Nếu nút không bấm được, tắt chặn quảng cáo cho trang này hoặc
          chơi với tư cách khách.
        </p>
      )}
    </div>
  )
}

/** Google sign-in (mock button while VITE_GOOGLE_AUTH_MOCK is on). `autoPrompt` opens Google One Tap. */
export function GoogleSignIn({
  onDone,
  autoPrompt = false,
}: {
  onDone?: () => void
  autoPrompt?: boolean
}) {
  const [googleError, setGoogleError] = useState(false)
  const login = useMutation({ mutationFn: loginWithGoogle, onSuccess: () => onDone?.() })
  const signIn = (idToken: string) => {
    setGoogleError(false)
    login.mutate(idToken)
  }

  const error = googleError ? GOOGLE_REFUSED : login.error && backendMessage(login.error)

  return (
    <div className="flex flex-col gap-2">
      {env.googleAuthMock ? (
        <Button
          type="button"
          variant="outline"
          className={googleButtonClass}
          disabled={login.isPending}
          onClick={() => {
            signIn(mockGoogleToken())
          }}
        >
          <GoogleLogo />
          Đăng nhập với Google (mock)
        </Button>
      ) : (
        <RealGoogleButton
          autoPrompt={autoPrompt}
          pending={login.isPending}
          onCredential={signIn}
          onGoogleError={() => {
            login.reset()
            setGoogleError(true)
          }}
        />
      )}
      {env.googleAuthMock && login.isPending && (
        <p role="status" className="text-center text-sm text-muted-foreground">
          Đang đăng nhập…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
