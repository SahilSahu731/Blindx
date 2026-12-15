import apiClient from "./client"

export interface ReviewNote {
  id: string
  text: string
  feeling: string | null
  meToo: number
  reports: number
  hidden: boolean
  kept: boolean
  cover: { hides: string; day: string | null; guessed: number; got: number; close: string[] } | null
  deletesOn: string
}

export interface ReviewPage {
  notes: ReviewNote[]
  count: number
  waiting: number
  emptyDay: string
  page: number
  totalPages: number
}

export type ReviewView = "reported" | "covered" | "all"
export type ReviewAction = "keep" | "remove" | "schedule" | "unschedule" | "clear"

export const pileReview = {
  list: async (view: ReviewView, page: number) =>
    (await apiClient.get<ReviewPage>("/pile/review", { params: { view, page } })).data,
  decide: async (id: string, action: ReviewAction) => {
    await apiClient.post(`/pile/review/${id}`, { action })
  },
}
