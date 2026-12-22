'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'
import type { components } from './schema'

type S = components['schemas']
export type BenefitType = S['BenefitType']
export type BenefitBody = Pick<S['CardBenefitDto'], 'accountId' | 'name' | 'categoryId' | 'merchantPattern' | 'benefitType' | 'benefitRate' | 'maxMonthlyCap' | 'isActive'>
// /card-benefits has no OpenAPI response schema: this mirrors CardBenefitDto. benefitRate is a fraction (0.05 = 5 %).
export type Benefit = { id: number; accountId: number; name: string; categoryId: number | null; merchantPattern: string | null; benefitType: BenefitType; benefitRate: number; maxMonthlyCap: number | null; isActive: boolean; accountName: string; categoryName: string | null }

export const useBenefits = () => useQuery({ queryKey: keys.benefits, queryFn: () => unwrapAs<Benefit[]>(api.GET('/api/v1/card-benefits')) })

export const createBenefit = (b: BenefitBody) => send(api.POST('/api/v1/card-benefits', { body: b }))
export const updateBenefit = (id: number, b: BenefitBody) => send(api.PUT('/api/v1/card-benefits/{id}', { params: { path: { id } }, body: { ...b, id } }))
export const deleteBenefit = (id: number) => send(api.DELETE('/api/v1/card-benefits/{id}', { params: { path: { id } } }))
