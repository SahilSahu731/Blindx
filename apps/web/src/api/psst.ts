import apiClient from "./client"

export interface ChatReport {
  id: string
  reason: "sexual" | "minor" | "threat" | "hate" | "scam" | "other"
  messages: { by: "reporter" | "reported"; text: string }[]
  drawing: { by: "reporter" | "reported"; points: number[] }[]
  media: ("photo" | "voice")[]
  day: string
  canBlock: boolean
}

export const psstReview = {
  list: async () => (await apiClient.get<{ count: number; reports: ChatReport[] }>("/psst/review")).data,
  media: async (id: string, at: number) => {
    const { type, data } = (await apiClient.get<{ type: string; data: string }>(`/psst/review/${id}/media/${at}`)).data
    return `data:${type};base64,${data}`
  },
  decide: async (id: string, action: "block" | "close") => {
    await apiClient.post(`/psst/review/${id}`, { action })
  },
}
