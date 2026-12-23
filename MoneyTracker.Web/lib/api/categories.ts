'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'
import type { components } from './schema'
import type { Category } from './types'

export type CategoryNode = Category & { children?: CategoryNode[] }
export type CategoryBody = Pick<Category, 'name' | 'parentId' | 'type' | 'icon' | 'color' | 'isHidden'>

// Tree with children and usage counts. System categories come too: they can be hidden but not edited or deleted.
export const useCategoryTree = () =>
  useQuery({ queryKey: [...keys.categories, 'tree'], queryFn: () => unwrapAs<CategoryNode[]>(api.GET('/api/v1/categories', { params: { query: { includeSystem: true } } })) })

export const createCategory = (b: CategoryBody) => send(api.POST('/api/v1/categories', { body: b }))
export const updateCategory = (id: number, b: CategoryBody) => send(api.PUT('/api/v1/categories/{id}', { params: { path: { id } }, body: { ...b, id } }))
export const setCategoryHidden = (id: number, isHidden: boolean) => send(api.PUT('/api/v1/categories/{id}/hidden', { params: { path: { id } }, body: { isHidden } }))
export const deleteCategory = (id: number) => send(api.DELETE('/api/v1/categories/{id}', { params: { path: { id } } }))

export const getMergePreview = (id: number, targetId: number) =>
  unwrapAs<components['schemas']['CategoryMergePreviewDto']>(api.GET('/api/v1/categories/{id}/merge-preview', { params: { path: { id }, query: { targetId } } }))
export const mergeCategory = (id: number, targetId: number, transactionIdsToMove: number[]) =>
  send(api.POST('/api/v1/categories/{id}/merge', { params: { path: { id } }, body: { targetId, transactionIdsToMove, isFullMerge: true } }))
