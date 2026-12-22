import { api } from './client'
import { unwrapAs } from './queries'
import type { EmailSuggestion } from './email-import'

// No OpenAPI response schema: this mirrors TextImportAnalysisDto.
export type TextAnalysis = { items: EmailSuggestion[]; totalDetected: number; aiTrainingDataId: number }
export const analyzeText = (text: string) => unwrapAs<TextAnalysis>(api.POST('/api/v1/text-import/analyze', { body: { text } }))
