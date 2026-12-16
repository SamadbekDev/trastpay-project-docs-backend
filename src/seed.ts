import { Project } from './types.js';

export const SEED_PROJECTS: Project[] = [
  {
    id: 'trastpay-core',
    slug: 'trastpay-core',
    name: 'TrastPay Core',
    description: 'Asosiy to‘lov tizimi, foydalanuvchi autentifikatsiyasi va raqamli hamyon mikroservislari.',
    accentColor: '#2563eb',
    badge: 'Core Platform',
    version: 'v2.4.0',
    repoUrl: 'https://git.trustbank.uz/trastpay-v2',
    microservices: [
      {
        id: 'payment-gateway',
        slug: 'payment-gateway',
        name: 'Payment Gateway',
        description: 'P2P o‘tkazmalar, kommunal to‘lovlar va tashqi protsessing (Uzcard / Humo) integratsiyasi.',
        version: 'v2.4.1',
        status: 'stable',
        techStack: ['Go 1.23', 'gRPC', 'Kafka', 'PostgreSQL', 'Redis'],
        baseUrl: 'https://api.trastpay.uz/payments/v2',
        ownerTeam: 'Core Payments Team',
        docs: [
          {
            id: 'pg-intro',
            slug: 'introduction',
            title: 'Kirish va Tez Boshlash',
            category: 'Getting Started',
            updatedAt: '2026-12-14',
            author: 'Azizbek K.',
            content: `# Payment Gateway — Kirish

**Payment Gateway** — TrastPay Core ekotizimidagi barcha to‘lov va P2P o‘tkazmalarni boshqaruvchi markaziy mikroservis.

> [!TIP]
> Yangi OpenAPI YAML faylini yuklash yoki copy-paste qilish uchun yuqori menyudan **YAML Studio** bo‘limiga o‘ting — barcha endpointlar real vaqtda avtomatik render bo‘ladi.

## Asosiy imkoniyatlar

- **Uzcard & Humo P2P** — kartadan kartaga tezkor o‘tkazmalar (SLA < 400ms)
- **Idempotency** — har bir tranzaksiya uchun \`X-Idempotency-Key\` kafolati
- **Two-Phase Commit** — \`hold\` → \`confirm\` / \`cancel\` mexanizmi
- **Webhook Notifications** — HMAC-SHA256 imzolangan real-time bildirishnomalar

## Muhit (Environments)

| Muhit | Base URL | Auth |
| --- | --- | --- |
| Sandbox | \`https://sandbox-api.trastpay.uz/payments/v2\` | Bearer JWT |
| Staging | \`https://stage-api.trastpay.uz/payments/v2\` | Bearer JWT + mTLS |
| Production | \`https://api.trastpay.uz/payments/v2\` | Bearer JWT + mTLS |

## Tez ulanish (cURL)

\`\`\`bash
curl -X POST "https://sandbox-api.trastpay.uz/payments/v2/transfers" \\
  -H "Authorization: Bearer YOUR_TOKEN" \\
  -H "X-Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d" \\
  -H "Content-Type: application/json" \\
  -d '{
    "senderCardToken": "tok_uzcard_9981",
    "receiverPan": "8600060412345678",
    "amount": 15000000,
    "currency": "UZS"
  }'
\`\`\`
`,
          },
          {
            id: 'pg-idempotency',
            slug: 'idempotency-and-retries',
            title: 'Idempotency va Retry',
            category: 'Architecture',
            updatedAt: '2026-12-10',
            author: 'Sardor M.',
            content: `# Idempotency va Retry Mexanizmi

Tarmoq uzilishlari paytida bitta to‘lov ikki marta yechilib ketmasligi uchun barcha \`POST\` so‘rovlarda \`X-Idempotency-Key\` sarlavhasi majburiy hisoblanadi.

## Qanday ishlaydi?

1. Klient har bir yangi to‘lov urinishi uchun UUIDv4 generatsiya qiladi.
2. Gateway ushbu kalitni Redis'da **24 soat** davomida saqlaydi.
3. Agar bir xil kalit bilan qayta so‘rov kelsa, yangi tranzaksiya ochilmaydi — dastlabki javob qaytariladi.

## Xatolik kodlari

| HTTP Status | Code | Tavsif |
| --- | --- | --- |
| \`409 Conflict\` | \`IDEMPOTENCY_IN_PROGRESS\` | Avvalgi so‘rov hali yakunlanmagan |
| \`422 Unprocessable\` | \`IDEMPOTENCY_PAYLOAD_MISMATCH\` | Bir xil kalit bilan boshqa summa yuborilgan |
| \`503 Service Unavailable\` | \`PROCESSING_TIMEOUT\` | Protsessing javob bermadi — retry qilish mumkin |

\`\`\`typescript
const idempotencyKey = crypto.randomUUID();
const res = await fetch('/payments/v2/transfers', {
  method: 'POST',
  headers: {
    'X-Idempotency-Key': idempotencyKey,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(payload),
});
\`\`\`
`,
          },
          {
            id: 'pg-webhooks',
            slug: 'webhook-security',
            title: 'Webhook Imzolash (HMAC)',
            category: 'Guides',
            updatedAt: '2026-12-08',
            author: 'Azizbek K.',
            content: `# Webhook Xavfsizligi

Tranzaksiya statusi o‘zgarganda Payment Gateway ro‘yxatdan o‘tgan URL manzilingizga \`POST\` so‘rov yuboradi.

## Imzoni tekshirish

Har bir webhook so‘rovida \`X-TrastPay-Signature\` headeri bo‘ladi:

\`\`\`typescript
import crypto from 'crypto';

export function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');

  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}
\`\`\`

## Retry Jadvali

Agar serveringiz \`2xx\` qaytarmasa, webhook quyidagi intervallar bilan qayta yuboriladi:
- 1-urinish: 10 soniya
- 2-urinish: 1 daqiqa
- 3-urinish: 5 daqiqa
- 4-urinish: 30 daqiqa
`,
          },
        ],
        changelog: [
          {
            version: 'v2.4.1',
            date: '2026-12-12',
            type: 'patch',
            changes: [
              'Humo kartalar uchun 3DS timeout 15s dan 25s ga oshirildi.',
              'Idempotency Redis lock TTL konfiguratsiyasi tuzatildi.',
            ],
          },
          {
            version: 'v2.4.0',
            date: '2026-11-28',
            type: 'minor',
            changes: [
              'Yangi `/transfers/{id}/receipt` PDF kvitansiya endpointi qo‘shildi.',
              'Webhook payloadiga `processingFee` maydoni kiritildi.',
            ],
          },
        ],
        openApiYaml: `openapi: 3.1.0
info:
  title: TrastPay Payment Gateway API
  version: "2.4.1"
  description: P2P o'tkazmalar, to'lovlar va tranzaksiya statuslarini boshqarish API spetsifikatsiyasi.
servers:
  - url: https://api.trastpay.uz/payments/v2
    description: Production Server
  - url: https://sandbox-api.trastpay.uz/payments/v2
    description: Sandbox Server
tags:
  - name: Transfers
    description: Kartadan kartaga (P2P) o'tkazmalar
  - name: Transactions
    description: Tranzaksiya tarixi va holatini tekshirish
  - name: Webhooks
    description: Webhook obunalarini boshqarish
components:
  securitySchemes:
    BearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
  schemas:
    TransferRequest:
      type: object
      required:
        - senderCardToken
        - receiverPan
        - amount
        - currency
      properties:
        senderCardToken:
          type: string
          example: tok_uzcard_998120
          description: Yuboruvchi karta tokeni
        receiverPan:
          type: string
          example: "8600060412345678"
          description: Qabul qiluvchi karta raqami (16 xonali)
        amount:
          type: integer
          example: 15000000
          description: Summa tiyinlarda (150 000.00 UZS = 15000000)
        currency:
          type: string
          enum: [UZS, USD]
          example: UZS
        comment:
          type: string
          example: "Do'stimga o'tkazma"
    TransferResponse:
      type: object
      properties:
        transactionId:
          type: string
          format: uuid
          example: "550e8400-e29b-41d4-a716-446655440000"
        status:
          type: string
          enum: [PENDING, PROCESSING, SUCCESS, FAILED]
          example: SUCCESS
        amount:
          type: integer
          example: 15000000
        commission:
          type: integer
          example: 75000
        createdAt:
          type: string
          format: date-time
          example: "2026-12-16T09:30:00Z"
paths:
  /transfers:
    post:
      tags:
        - Transfers
      summary: Yangi P2P o'tkazma yaratish
      description: Kartadan kartaga tezkor o'tkazma boshlash. Idempotency kaliti majburiy.
      operationId: createTransfer
      security:
        - BearerAuth: []
      parameters:
        - name: X-Idempotency-Key
          in: header
          required: true
          description: Takroriy tranzaksiyalarni oldini olish uchun UUIDv4
          schema:
            type: string
            format: uuid
            example: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
      requestBody:
        required: true
        description: O'tkazma parametrlari
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/TransferRequest'
      responses:
        "201":
          description: O'tkazma muvaffaqiyatli yaratildi
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TransferResponse'
        "400":
          description: Noto'g'ri so'rov parametrlari
          content:
            application/json:
              example:
                code: INVALID_CARD_PAN
                message: "Karta raqami noto'g'ri formatda"
        "401":
          description: Avtorizatsiya xatoligi
  /transfers/{transactionId}/confirm:
    post:
      tags:
        - Transfers
      summary: OTP orqali o'tkazmani tasdiqlash
      description: Ikki bosqichli o'tkazmani SMS OTP kod bilan yakunlaydi.
      operationId: confirmTransfer
      security:
        - BearerAuth: []
      parameters:
        - name: transactionId
          in: path
          required: true
          description: Tranzaksiya UUID identifikatori
          schema:
            type: string
            example: "550e8400-e29b-41d4-a716-446655440000"
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                otpCode:
                  type: string
                  example: "482910"
      responses:
        "200":
          description: O'tkazma tasdiqlandi
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TransferResponse'
  /transactions:
    get:
      tags:
        - Transactions
      summary: Tranzaksiyalar ro'yxatini olish
      description: Filtr va sahifalash orqali foydalanuvchi tranzaksiyalarini qaytaradi.
      operationId: listTransactions
      security:
        - BearerAuth: []
      parameters:
        - name: status
          in: query
          required: false
          description: Tranzaksiya holati bo'yicha filtr
          schema:
            type: string
            enum: [PENDING, SUCCESS, FAILED]
            example: SUCCESS
        - name: limit
          in: query
          required: false
          schema:
            type: integer
            example: 20
        - name: offset
          in: query
          required: false
          schema:
            type: integer
            example: 0
      responses:
        "200":
          description: Tranzaksiyalar ro'yxati
          content:
            application/json:
              example:
                total: 124
                items:
                  - transactionId: "550e8400-e29b-41d4-a716-446655440000"
                    status: "SUCCESS"
                    amount: 15000000
                    currency: "UZS"
  /transactions/{transactionId}:
    get:
      tags:
        - Transactions
      summary: Tranzaksiya tafsilotlari
      operationId: getTransactionById
      security:
        - BearerAuth: []
      parameters:
        - name: transactionId
          in: path
          required: true
          schema:
            type: string
            example: "550e8400-e29b-41d4-a716-446655440000"
      responses:
        "200":
          description: Tranzaksiya topildi
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/TransferResponse'
        "404":
          description: Tranzaksiya topilmadi
  /webhooks:
    post:
      tags:
        - Webhooks
      summary: Webhook URL ro'yxatdan o'tkazish
      operationId: registerWebhook
      security:
        - BearerAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                url:
                  type: string
                  example: "https://merchant.uz/api/trastpay-hook"
                events:
                  type: array
                  items:
                    type: string
                  example: ["transfer.succeeded", "transfer.failed"]
      responses:
        "201":
          description: Webhook yaratildi
`,
      },
      {
        id: 'auth-service',
        slug: 'auth-service',
        name: 'Auth & Identity',
        description: 'OAuth2, JWT tokenlar, SMS OTP verifikatsiya va qurilma sessiyalarini boshqarish.',
        version: 'v1.9.0',
        status: 'stable',
        techStack: ['Java 21', 'Spring Boot 3', 'Redis', 'Keycloak', 'PostgreSQL'],
        baseUrl: 'https://api.trastpay.uz/auth/v1',
        ownerTeam: 'Identity & Security Team',
        docs: [
          {
            id: 'auth-intro',
            slug: 'overview',
            title: 'Autentifikatsiya Arxitekturasi',
            category: 'Getting Started',
            updatedAt: '2026-12-11',
            author: 'Dilshod R.',
            content: `# Auth & Identity Service

Barcha TrastPay mikroservislari **RS256** algoritmi bilan imzolangan JWT Access Tokenlar orqali himoyalangan.

## Token muddatlari

- **Access Token**: 15 daqiqa
- **Refresh Token**: 30 kun (rotation bilan)
- **OTP Code**: 3 daqiqa, maksimal 3 urinish

## JWKS Endpoint

Mikroservislar public key'larni quyidagi manzildan keshlaydi:

\`\`\`
GET https://api.trastpay.uz/auth/v1/.well-known/jwks.json
\`\`\`
`,
          },
        ],
        changelog: [
          {
            version: 'v1.9.0',
            date: '2026-12-01',
            type: 'minor',
            changes: ['Biometrik Passkey login qo‘llab-quvvatlashi qo‘shildi.'],
          },
        ],
        openApiYaml: `openapi: 3.1.0
info:
  title: TrastPay Auth & Identity API
  version: "1.9.0"
  description: Foydalanuvchi login, OTP tasdiqlash va JWT token yangilash xizmati.
servers:
  - url: https://api.trastpay.uz/auth/v1
    description: Production Auth
tags:
  - name: Authentication
    description: Login va OTP jarayonlari
  - name: Sessions
    description: Faol qurilma sessiyalari
paths:
  /otp/send:
    post:
      tags: [Authentication]
      summary: Telefon raqamga SMS OTP yuborish
      operationId: sendOtp
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                phone:
                  type: string
                  example: "+998901234567"
                deviceId:
                  type: string
                  example: "ios-18-iphone16pro"
      responses:
        "200":
          description: OTP yuborildi
          content:
            application/json:
              example:
                otpToken: "otp_8f9a21c"
                expiresInSeconds: 180
  /otp/verify:
    post:
      tags: [Authentication]
      summary: OTP kodni tasdiqlash va JWT olish
      operationId: verifyOtp
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                otpToken:
                  type: string
                  example: "otp_8f9a21c"
                code:
                  type: string
                  example: "123456"
      responses:
        "200":
          description: Muvaffaqiyatli autentifikatsiya
          content:
            application/json:
              example:
                accessToken: "eyJhbGciOiJSUzI1NiIs..."
                refreshToken: "rt_91284a90b..."
                expiresIn: 900
  /sessions:
    get:
      tags: [Sessions]
      summary: Faol sessiyalar ro'yxati
      operationId: getActiveSessions
      responses:
        "200":
          description: Sessiyalar ro'yxati
          content:
            application/json:
              example:
                sessions:
                  - id: "sess_01"
                    device: "iPhone 16 Pro"
                    ip: "185.139.137.12"
                    lastActive: "2026-12-16T09:10:00Z"
  /sessions/{sessionId}:
    delete:
      tags: [Sessions]
      summary: Sessiyani bekor qilish (Logout)
      operationId: revokeSession
      parameters:
        - name: sessionId
          in: path
          required: true
          schema:
            type: string
            example: "sess_01"
      responses:
        "204":
          description: Sessiya muvaffaqiyatli o'chirildi
`,
      },
      {
        id: 'wallet-service',
        slug: 'wallet-service',
        name: 'Wallet Service',
        description: 'Raqamli hamyon balansi, double-entry ledger va bonus ballar hisobi.',
        version: 'v1.4.0',
        status: 'beta',
        techStack: ['Go 1.23', 'PostgreSQL', 'ClickHouse'],
        baseUrl: 'https://api.trastpay.uz/wallets/v1',
        ownerTeam: 'Ledger Team',
        docs: [
          {
            id: 'wallet-ledger',
            slug: 'ledger-design',
            title: 'Double-Entry Ledger Dizayni',
            category: 'Architecture',
            updatedAt: '2026-12-05',
            author: 'Jasur T.',
            content: `# Wallet Ledger Arxitekturasi

Har bir balans o‘zgarishi **immutable** debit/credit yozuvlari ko‘rinishida saqlanadi.

## Asosiy qoidalar

- Balans hech qachon to‘g‘ridan-to‘g‘ri \`UPDATE\` qilinmaydi — faqat \`ledger_entries\` jadvaliga yoziladi.
- Barcha summalar \`BIGINT\` tiyinlarda saqlanadi (floating point ishlatilmaydi).
`,
          },
        ],
        changelog: [
          {
            version: 'v1.4.0',
            date: '2026-12-02',
            type: 'minor',
            changes: ['Cashback hamyon turi qo‘shildi.'],
          },
        ],
        openApiYaml: `openapi: 3.1.0
info:
  title: TrastPay Wallet Service API
  version: "1.4.0"
  description: Raqamli hamyon balansi va operatsiyalari.
servers:
  - url: https://api.trastpay.uz/wallets/v1
tags:
  - name: Wallets
    description: Hamyon balansi va holati
paths:
  /wallets/{walletId}:
    get:
      tags: [Wallets]
      summary: Hamyon balansini olish
      operationId: getWallet
      parameters:
        - name: walletId
          in: path
          required: true
          schema:
            type: string
            example: "wlt_998001"
      responses:
        "200":
          description: Hamyon ma'lumotlari
          content:
            application/json:
              example:
                walletId: "wlt_998001"
                balance: 54000000
                currency: "UZS"
                status: "ACTIVE"
`,
      },
    ],
  },
  {
    id: 'trastbusiness',
    slug: 'trastbusiness',
    name: 'TrastBusiness',
    description: 'Biznes mijozlar va merchantlar uchun e-commerce checkout, QR to‘lov va settlement xizmatlari.',
    accentColor: '#059669',
    badge: 'B2B & Merchants',
    version: 'v1.8.0',
    repoUrl: 'https://git.trustbank.uz/trastbusiness',
    microservices: [
      {
        id: 'merchant-api',
        slug: 'merchant-api',
        name: 'Merchant Checkout API',
        description: 'Onlayn do‘konlar uchun invoice yaratish, QR to‘lov va qaytarish (refund) API.',
        version: 'v1.8.2',
        status: 'stable',
        techStack: ['Node.js 22', 'NestJS', 'RabbitMQ', 'PostgreSQL'],
        baseUrl: 'https://merchant.trastpay.uz/api/v1',
        ownerTeam: 'B2B Merchant Team',
        docs: [
          {
            id: 'merch-start',
            slug: 'merchant-quickstart',
            title: 'Merchant Integratsiya Qo‘llanmasi',
            category: 'Getting Started',
            updatedAt: '2026-12-13',
            author: 'Bobur A.',
            content: `# Merchant Checkout Integratsiyasi

Onlayn do‘koningizga TrastPay orqali to‘lov qabul qilishni 10 daqiqada ulang.

## Jarayon bosqichlari

1. Backend orqali \`POST /invoices\` ga so‘rov yuborib \`checkoutUrl\` oling.
2. Mijozni \`checkoutUrl\` sahifasiga yo‘naltiring yoki QR kodni ko‘rsating.
3. To‘lov yakunlangach, Webhook orqali tasdiqni qabul qiling.

\`\`\`json
{
  "orderId": "ORD-2026-9912",
  "amount": 25000000,
  "returnUrl": "https://shop.uz/payment/success"
}
\`\`\`
`,
          },
        ],
        changelog: [
          {
            version: 'v1.8.2',
            date: '2026-12-09',
            type: 'patch',
            changes: ['Partial refund (qisman qaytarish) qo‘shildi.'],
          },
        ],
        openApiYaml: `openapi: 3.1.0
info:
  title: TrastBusiness Merchant API
  version: "1.8.2"
  description: Merchantlar uchun invoice, checkout va refund API.
servers:
  - url: https://merchant.trastpay.uz/api/v1
tags:
  - name: Invoices
    description: To'lov hisob-fakturalari
  - name: Refunds
    description: To'lovni qaytarish
paths:
  /invoices:
    post:
      tags: [Invoices]
      summary: Yangi to'lov invoice yaratish
      operationId: createInvoice
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                orderId:
                  type: string
                  example: "ORD-2026-9912"
                amount:
                  type: integer
                  example: 25000000
                returnUrl:
                  type: string
                  example: "https://shop.uz/success"
      responses:
        "201":
          description: Invoice yaratildi
          content:
            application/json:
              example:
                invoiceId: "inv_77291"
                checkoutUrl: "https://checkout.trastpay.uz/inv_77291"
                qrPayload: "000201010212..."
  /invoices/{invoiceId}/refund:
    post:
      tags: [Refunds]
      summary: To'lovni qaytarish (Full / Partial)
      operationId: refundInvoice
      parameters:
        - name: invoiceId
          in: path
          required: true
          schema:
            type: string
            example: "inv_77291"
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                amount:
                  type: integer
                  example: 10000000
                reason:
                  type: string
                  example: "Mijoz mahsulotni qaytardi"
      responses:
        "200":
          description: Qaytarish boshlandi
`,
      },
      {
        id: 'settlement-engine',
        slug: 'settlement-engine',
        name: 'Settlement Engine',
        description: 'Kunlik kliring, merchant hisob raqamlariga pul o‘tkazish va hisobotlar.',
        version: 'v1.2.0',
        status: 'stable',
        techStack: ['Python 3.12', 'FastAPI', 'Celery', 'PostgreSQL'],
        baseUrl: 'https://settlement.trastpay.uz/api/v1',
        ownerTeam: 'Finance Core Team',
        docs: [
          {
            id: 'settle-intro',
            slug: 'daily-clearing',
            title: 'Kunlik Kliring Jarayoni',
            category: 'Getting Started',
            updatedAt: '2026-12-06',
            author: 'Madina N.',
            content: `# Settlement & Daily Clearing

Har kuni soat **00:15 (Asia/Tashkent)** da barcha tasdiqlangan merchant tranzaksiyalari yig‘ilib, bank kliring fayllari shakllantiriladi.
`,
          },
        ],
        changelog: [],
        openApiYaml: `openapi: 3.1.0
info:
  title: Settlement Engine API
  version: "1.2.0"
servers:
  - url: https://settlement.trastpay.uz/api/v1
tags:
  - name: Batches
    description: Kliring paketlari
paths:
  /batches:
    get:
      tags: [Batches]
      summary: Kliring paketlari ro'yxati
      operationId: listBatches
      parameters:
        - name: date
          in: query
          schema:
            type: string
            format: date
            example: "2026-12-16"
      responses:
        "200":
          description: Paketlar ro'yxati
          content:
            application/json:
              example:
                batches:
                  - batchId: "BCH-20261216"
                    totalAmount: 9850000000
                    status: "SETTLED"
`,
      },
    ],
  },
  {
    id: 'trastcard',
    slug: 'trastcard',
    name: 'TrastCard',
    description: 'Virtual va jismoniy bank kartalarini chiqarish, limitlar va 3DS xavfsizlik tizimi.',
    accentColor: '#7c3aed',
    badge: 'Card Issuing',
    version: 'v3.1.0',
    repoUrl: 'https://git.trustbank.uz/trastcard',
    microservices: [
      {
        id: 'card-issuing',
        slug: 'card-issuing',
        name: 'Card Issuing Service',
        description: 'Virtual Humo/Visa kartalar ochish, bloklash va kunlik limitlarni boshqarish.',
        version: 'v3.1.0',
        status: 'stable',
        techStack: ['Java 21', 'HSM', 'ISO-8583', 'Oracle DB'],
        baseUrl: 'https://cards.trastpay.uz/api/v3',
        ownerTeam: 'Card Processing Team',
        docs: [
          {
            id: 'card-intro',
            slug: 'virtual-cards',
            title: 'Virtual Karta Chiqarish',
            category: 'Getting Started',
            updatedAt: '2026-12-15',
            author: 'Timur S.',
            content: `# Card Issuing Service

PCI-DSS Level 1 talablariga mos ravishda virtual kartalarni real vaqtda emissiya qilish xizmati.

## Xavfsizlik talablari

- Karta PAN ma'lumotlari hech qachon loglarga yozilmaydi.
- CVV faqat HSM orqali shifrlangan kanalda beriladi.
`,
          },
        ],
        changelog: [
          {
            version: 'v3.1.0',
            date: '2026-12-15',
            type: 'minor',
            changes: ['Visa Virtual USD karta emissiyasi ishga tushirildi.'],
          },
        ],
        openApiYaml: `openapi: 3.1.0
info:
  title: TrastCard Issuing API
  version: "3.1.0"
servers:
  - url: https://cards.trastpay.uz/api/v3
tags:
  - name: Cards
    description: Karta emissiyasi va boshqaruvi
paths:
  /cards/virtual:
    post:
      tags: [Cards]
      summary: Yangi virtual karta ochish
      operationId: issueVirtualCard
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                userId:
                  type: string
                  example: "usr_44102"
                productCode:
                  type: string
                  enum: [HUMO_VIRTUAL, VISA_VIRTUAL_USD]
                  example: "VISA_VIRTUAL_USD"
      responses:
        "201":
          description: Virtual karta ochildi
          content:
            application/json:
              example:
                cardId: "crd_99210"
                maskedPan: "4294 **** **** 8821"
                expiry: "12/29"
                status: "ACTIVE"
  /cards/{cardId}/freeze:
    patch:
      tags: [Cards]
      summary: Kartani vaqtincha bloklash
      operationId: freezeCard
      parameters:
        - name: cardId
          in: path
          required: true
          schema:
            type: string
            example: "crd_99210"
      responses:
        "200":
          description: Karta bloklandi
`,
      },
    ],
  },
];
