import React, {useEffect, useMemo, useState} from "react"
import ReactMarkdown from "react-markdown"
import {useTranslation} from "react-i18next"
import ErrorInfo from "../components/ErrorInfo"
import Card from "react-bootstrap/Card"
import {getValueForCurrentLanguage} from "../helpers/helpers"

const CustomPage = ({markdownUrl}) => {
  const {i18n} = useTranslation()
  const [content, setContent] = useState(null)
  const [error, setError] = useState(null)
  const markdownUrlForLanguage = useMemo(
    () =>
      getValueForCurrentLanguage(
        (lng) => markdownUrl[lng],
        i18n.resolvedLanguage,
        i18n.languages
      ),
    [markdownUrl, i18n.resolvedLanguage, i18n.languages]
  )

  useEffect(() => {
    if (!markdownUrlForLanguage) {
      setError({
        statusCode: 500,
        statusText: "No markdown URL configured for the current language.",
      })
      return
    }
    setContent(null)
    setError(null)
    const controller = new AbortController()

    async function loadContent() {
      try {
        const response = await fetch(markdownUrlForLanguage, {
          signal: controller.signal,
        })
        if (!response.ok) {
          setError({statusCode: response.status})
          return
        }
        const text = await response.text()
        if (isMarkdownResponse(response, text, markdownUrlForLanguage)) {
          setContent(text)
          return
        }
        setError({
          statusCode: 500,
          statusText: "No valid markdown response available.",
        })
      } catch (err) {
        if (err.name === "AbortError") {
          return
        }
        setError({statusCode: 500, statusText: err.message})
      }
    }

    void loadContent()
    return () => controller.abort()
  }, [markdownUrlForLanguage])

  return (
    <div className="container my-3">
      {error && <ErrorInfo {...error} />}
      {!error && content === null && <div>Loading&hellip;</div>}
      {content !== null && (
        <Card>
          <Card.Body>
            <ReactMarkdown>{content}</ReactMarkdown>
          </Card.Body>
        </Card>
      )}
    </div>
  )
}

function isMarkdownResponse(response, text, url) {
  const contentType = response.headers?.get?.("content-type")?.toLowerCase() || ""
  if (contentType.includes("text/html") || looksLikeHtmlDocument(text)) {
    return false
  }
  if (
    contentType.includes("markdown") ||
    contentType.includes("text/plain") ||
    url.toLowerCase().endsWith(".md") ||
    url.toLowerCase().endsWith(".markdown")
  ) {
    return true
  }
  return text.trim().length > 0
}

function looksLikeHtmlDocument(text) {
  const normalizedText = text.trim().toLowerCase()
  return (
    normalizedText.startsWith("<!doctype html") || normalizedText.startsWith("<html")
  )
}

export default CustomPage
