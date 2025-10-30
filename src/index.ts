import { Hono } from 'hono'

type Bindings = {
  _20251031_test: R2Bucket
}

type FileListItem = {
  id: string
  name: string
  size: number
  uploaded: string
  contentType?: string
}

const app = new Hono<{ Bindings: Bindings }>()

/**
 * R2バケット内のファイルリストを取得
 */
app.get('/files', async (c) => {
  try {
    const bucket = c.env._20251031_test
    const listed = await bucket.list()

    const fileList: FileListItem[] = listed.objects.map((obj) => ({
      id: obj.key,
      name: obj.key,
      size: obj.size,
      uploaded: obj.uploaded.toISOString(),
      contentType: obj.httpMetadata?.contentType,
    }))

    return c.json({
      success: true,
      count: fileList.length,
      files: fileList,
    })
  } catch (error) {
    console.error('ファイルリスト取得エラー:', error)
    return c.json(
      {
        success: false,
        error: 'ファイルリストの取得中にエラーが発生しました',
        details: error instanceof Error ? error.message : '不明なエラー'
      },
      500
    )
  }
})

/**
 * IDを指定してファイルをダウンロード
 */
app.get('/files/:id', async (c) => {
  try {
    const bucket = c.env._20251031_test
    const fileId = c.req.param('id')

    if (!fileId) {
      return c.json(
        {
          success: false,
          error: 'ファイルIDが指定されていません'
        },
        400
      )
    }

    // R2からファイルを取得
    const object = await bucket.get(fileId)

    if (!object) {
      return c.json(
        {
          success: false,
          error: '指定されたファイルが見つかりません'
        },
        404
      )
    }

    // ArrayBufferとして展開
    const arrayBuffer = await object.arrayBuffer()

    // レスポンスヘッダーを設定してファイルを返す
    const headers = new Headers()
    headers.set('Content-Type', object.httpMetadata?.contentType || 'application/octet-stream')
    headers.set('Content-Disposition', `attachment; filename="${fileId}"`)
    headers.set('Content-Length', String(arrayBuffer.byteLength))

    return new Response(arrayBuffer, {
      status: 200,
      headers,
    })
  } catch (error) {
    console.error('ファイルダウンロードエラー:', error)
    return c.json(
      {
        success: false,
        error: 'ファイルのダウンロード中にエラーが発生しました',
        details: error instanceof Error ? error.message : '不明なエラー'
      },
      500
    )
  }
})

export default app
