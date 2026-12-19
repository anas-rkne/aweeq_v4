import { Navigate, useParams } from "react-router-dom"
import { ProductEditorPage } from "../../../../components/studio/products/product-editor-page"

export default function ProductEditorRoutePage() {
  const { id } = useParams<{ id: string }>()

  if (!id) {
    return <Navigate to="/catalog/products" replace />
  }

  return <ProductEditorPage key={id} productId={id} />
}
