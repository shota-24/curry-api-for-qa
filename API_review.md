# API仕様書レビュー報告書

## 対象
**ファイル名**：`document/API仕様書.yml`  
**対象API**：`GET /users/{userId}/orders`  
**目的**：ユーザーの注文履歴を取得するAPI仕様書の品質確認  
**レビュー観点**：  
- 必須フィールド（required）の定義漏れ  
- エラーレスポンス（400, 403, 404）の不足  
- データ型・制約（pattern, minimum, maximum）の不備  
- 認証方式の妥当性  
- 例文（Example）の正確性  

---

## 1. 必須フィールド（required）の定義漏れ

### 指摘内容
`OrderResponse`スキーマ内で、テーブルの`NOT NULL`制約に対応していない項目が存在。  
これらは必須項目として`required`に追加する必要があります。

| フィールド名 | 理由 |
|---------------|------|
| `id` | 主キーであり`NOT NULL`制約が想定される |
| `userId` | 外部キー制約（NOT NULL）　実装でセットされているにも関わらず仕様書に明記なし |
| `status` | 注文状態は必須情報 |
| `sub_total` | 金額がNULLだと集計が不可能　実装ではTotalPriceと表記、フィールド名不一致 |
| `orderDate` | 注文日がNULLだと履歴として不明確 |
| `destinationName` | 注文者情報が必須 |
| `destinationEmail` | 通知用に必須　実装でセットされているにも関わらず仕様書に明記なし |
| `destinationZipcode` | 配送先指定に必須 |
| `destinationAddress` | 配送先住所に必須 |
| `destinationTel` | 配送連絡用に必須 |
| `paymentMethod` | 支払い方法が不明だと決済不能 |
| `items` | 注文詳細が存在しないと履歴不完全 　実装ではOrderItemListと表記、フィールド名不一致|

### 修正提案
```yaml
required:
  - id
  - userId
  - status
  - sub_total
  - orderDate
  - destinationName
  - destinationEmail
  - destinationZipcode
  - destinationAddress
  - destinationTel
  - paymentMethod
  - items
```

## 2. エラーレスポンス（400, 403, 404）の不足

### 指摘内容
現在の仕様では `200 OK` と `401`, `500` のみ定義されており、異常系の想定ケースが不足しています。  
コントローラ実装（`UserApiController`）では以下の例外パターンが発生する可能性があるため、  
該当するHTTPステータスコードとレスポンススキーマの追加が必要です。

| ステータスコード | エラー名 | 発生条件 | 対応例外 |
|------------------|-----------|-----------|-----------|
| 400 | Bad Request | Authorizationヘッダのフォーマット不正 | ヘッダの欠落やBase64形式不正 |
| 401 | Unauthorized | ログイン情報が無効 | `LoginFailedException` |
| 403 | Forbidden | ログインしたユーザーと`userId`が不一致 | `UnauthorizedAccessException` |
| 404 | Not Found | 該当ユーザーに注文履歴が存在しない | `orderService.findByOrder()`が空 |
| 500 | Internal Server Error | サーバ内部エラー | 既存定義あり |

### 修正提案（YAML追加例）
```yaml
responses:
  '400':
    description: 不正なリクエストです（ヘッダまたはパラメータが不正）
    content:
      application/json:
        schema:
          $ref: "#/components/schemas/ErrorResponse"
        example:
          status: 400
          message: "リクエストが不正です。"

  '403':
    description: 権限がありません（他ユーザーの履歴を取得しようとしました）
    content:
      application/json:
        schema:
          $ref: "#/components/schemas/ErrorResponse"
        example:
          status: 403
          message: "アクセス権限がありません。"

  '404':
    description: 該当する注文履歴が存在しません
    content:
      application/json:
        schema:
          $ref: "#/components/schemas/ErrorResponse"
        example:
          status: 404
          message: "該当する注文履歴が見つかりません。"
```
## 3. データ型・制約（pattern, minimum, maximum）の不備

### 指摘内容
`OrderResponse` スキーマ内で、データ型や値制約（`pattern`、`minimum`、`maximum`）に一部未定義の項目が確認されました。  
特に `status` および `paymentMethod` は数値コードを使用しているにもかかわらず、仕様上その対応関係の説明が不足しています。

| フィールド名 | 問題点 | 修正提案 |
|---------------|----------|-----------|
| `id` | 数値であることを明示していない | `type: integer`, `minimum: 1` を指定 |
| `userId` | 数値であることを明示していない | `type: integer`, `minimum: 1` を指定 |
| `status` | 数値コードの意味が不明確 | `enum: [0,1,2,3,4,9]` および説明文を追加 |
| `totalPrice` | 金額の下限が未定義 | `type: integer`, `minimum: 0` を指定 |
| `orderDate` | 日付フォーマットの指定なし | `type: string`, `format: date` を指定 |
| `destinationEmail` | メール形式バリデーションが欠如 | `type: string`, `format: email` を指定 |
| `destinationZipcode` | 郵便番号形式の定義なし | `type: string`, `pattern: '^[0-9]{3}-[0-9]{4}$'` を指定 |
| `destinationTel` | 電話番号形式の定義なし | `type: string`, `pattern: '^[0-9]{2,4}-[0-9]{2,4}-[0-9]{3,4}$'` を指定 |
| `paymentMethod` | 数値コードの意味が不明確 | `enum: [0,1]` および説明文を追加 |
| `items.price` | 金額の下限が未定義 | `type: integer`, `minimum: 0` を指定 |

---

### 修正提案（抜粋）

```yaml
OrderResponse:
  type: object
  properties:
    id:
      type: integer
      minimum: 1
    userId:
      type: integer
      minimum: 1
    status:
      type: integer
      enum: [0, 1, 2, 3, 4, 9]
      description: >
        注文ステータスコード。
        0=注文前, 1=未入金, 2=入金済, 3=発送済, 4=配達完了, 9=キャンセル
      x-enumNames: ["PREORDER", "UNPAID", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"]
    totalPrice:
      type: integer
      minimum: 0
    orderDate:
      type: string
      format: date
    destinationEmail:
      type: string
      format: email
    destinationZipcode:
      type: string
      pattern: '^[0-9]{3}-[0-9]{4}$'
    destinationTel:
      type: string
      pattern: '^[0-9]{2,4}-[0-9]{2,4}-[0-9]{3,4}$'
    paymentMethod:
      type: integer
      enum: [0, 1]
      description: >
        支払い方法コード。
        0=代金引換, 1=クレジットカード
    items:
      type: array
      items:
        type: object
        properties:
          id:
            type: integer
          itemId:
            type: integer
          quantity:
            type: integer
            minimum: 1
          size:
            type: string
            maxLength: 1
          price:
            type: integer
            minimum: 0
          toppings:
            type: array
            items:
              $ref: "#/components/schemas/OrderTopping"
```
### 4. 認証方式の妥当性

#### ■ 問題点
- 現在のAPI仕様書には、**認証および通信セキュリティに関する記述が存在しない**。  
- 注文履歴など、ユーザーの個人情報を扱うエンドポイントにおいても、**アクセス制御の仕組みが不明確**。  
- `securitySchemes` や `security` セクションの定義が存在せず、クライアント側が**どのように認証を行うべきか判断できない**。  
- Basic認証を採用している場合、パスワードが平文でエンコードされて送信されるため、**盗聴リスクが高い**というセキュリティ上の懸念がある。

#### ■ 改善提案
- 通信経路の安全性を担保するため、**全API通信をHTTPS通信前提**とする仕様に更新する。  
- 認証方式として **Bearerトークン（JWT）方式** を採用し、API仕様書内の `components > securitySchemes` にスキームを明記する。  
- 各エンドポイントごとに `security` セクションを定義し、**認証が必須であることを明示**する。  
- 必要に応じて、**管理者・一般ユーザーなどの認可スコープ（アクセス範囲）**を定義し、アクセス制御のルールを明確化する。

#### ■ 改訂方針
今後の仕様書では、以下を前提とする：
1. すべての通信は **HTTPS** 経由で行う。  
2. 認証方式は **JWT（Bearerトークン）方式** とし、ヘッダに `"Authorization: Bearer <token>"` を指定する。  
3. `securitySchemes` および `security` の定義を仕様書内に追加し、クライアント認証の流れを明文化する。  

これにより、API利用者に対して安全なアクセス制御と通信経路の保護を両立できるようにする。

 ```yaml
   components:
     securitySchemes:
       bearerAuth:
         type: http
         scheme: bearer
         bearerFormat: JWT

   security:
     - bearerAuth: []
  ```
## 5. 例文の正確性

### 問題点
- `example` の構造と実際のスキーマ定義に差異が見られる。
  - `destination_email` プロパティがスキーマに存在しないが、実装（Controller）では使用されている。
  - `status` や `payment_method` の例がスキーマで定義された値（例：「入金済」「クレジットカード払い」）と一致していないケースがある。
- 日付フォーマットが `YYYY/MM/DD` と `YYYY-MM-DD` のように混在している。
- 金額フィールド（`sub_total`, `price`, `toppings.price`）の例に一貫性がない。

### 改善提案
- コントローラー実装（`OrderResponse`）およびDB構造に合わせて例文を再定義する。
- すべての日時はISO 8601形式（例：`2025-11-06T10:00:00Z`）に統一する。
- `payment_method` と `status` はシステム上の定義値（例：`入金済`, `クレジットカード払い`）を正確に示す。
- 数値項目は整数型（`integer`）として表記し、通貨単位は記載しない。

### 修正版の例
```yaml
example:
  - id: 1
    userId: 12
    status: 2
    totalPrice: 2980
    orderDate: "2025-10-25"
    destinationEmail: "yamada@example.com"
    destinationZipcode: "279-0031"
    destinationTel: "090-1234-5678"
    paymentMethod: 1
    items:
      - id: 2
        itemId: 5
        quantity: 1
        size: "L"
        price: 2680
        toppings:
          - id: 2
            name: "オニオン"
            price: 300
          - id: 3
            name: "ツナマヨ"
            price: 300
