import { ResultLoader } from '@/components/result/ResultLoader'

export default async function ResultadoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ResultLoader id={id} />
}
