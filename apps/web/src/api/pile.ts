import apiClient from "./client"

export interface ReviewNote {
  id: string
  text: string
  question: string | null
  meToo: number
  reports: number
  hidden: boolean
  kept: boolean
  deletesOn: string
}

export interface ReviewPage {
  notes: ReviewNote[]
  count: number
  waiting: number
  page: number
  totalPages: number
}

export type ReviewView = "reported" | "all"

export const pileReview = {
  list: async (view: ReviewView, page: number) =>
    (await apiClient.get<ReviewPage>("/pile/review", { params: { view, page } })).data,
  decide: async (id: string, action: "keep" | "remove") => {
    await apiClient.post(`/pile/review/${id}`, { action })
  },
}
