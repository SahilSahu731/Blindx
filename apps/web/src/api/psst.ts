import apiClient from "./client"

export interface ChatReport {
  id: string
  reason: "sexual" | "minor" | "threat" | "hate" | "scam" | "other"
  messages: { by: "reporter" | "reported"; text: string }[]
  drawing: { by: "reporter" | "reported"; points: number[] }[]
  day: string
  canBlock: boolean
}

export const psstReview = {
  list: async () => (await apiClient.get<{ count: number; reports: ChatReport[] }>("/psst/review")).data,
  decide: async (id: string, action: "block" | "close") => {
    await apiClient.post(`/psst/review/${id}`, { action })
  },
}
