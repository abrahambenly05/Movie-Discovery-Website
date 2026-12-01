import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'

const MAX_RETRIES = 3

type RetryableConfig = InternalAxiosRequestConfig & { __retryCount?: number }

const axiosInstance = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    headers: {
        'content-type': 'application/json',
    },
})

axiosInstance.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

// Retry GET requests that fail because the serverless backend is still waking up
axiosInstance.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const config = error.config as RetryableConfig | undefined
        if (!config) return Promise.reject(error)

        const isGet = (config.method ?? 'get').toLowerCase() === 'get'
        const isTransient = !error.response || error.response.status >= 500
        const retryCount = config.__retryCount ?? 0

        if (isGet && isTransient && retryCount < MAX_RETRIES) {
            const nextCount = retryCount + 1
            config.__retryCount = nextCount
            await new Promise((resolve) => setTimeout(resolve, 1000 * nextCount))
            return axiosInstance(config)
        }

        return Promise.reject(error)
    }
)

export default axiosInstance