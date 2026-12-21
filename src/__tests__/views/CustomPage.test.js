import React from "react"
import i18next from "i18next"
import {I18nextProvider, initReactI18next} from "react-i18next"
import {act, render, screen, waitFor} from "@testing-library/react"

jest.mock("react-markdown", () => ({
  __esModule: true,
  default: (props) => <>{props.children}</>,
}), {virtual: true})

const CustomPage = require("../../views/CustomPage").default

async function createI18n(lng, fallbackLng = ["en", "de"]) {
  const i18n = i18next.createInstance()
  await i18n.use(initReactI18next).init({
    lng,
    fallbackLng,
    resources: {
      en: {translation: {}},
      de: {translation: {}},
      fr: {translation: {}},
    },
  })
  return i18n
}

describe("CustomPage", () => {
  const createFetchResponse = ({
    ok = true,
    status = 200,
    text = "# markdown",
    contentType = "text/markdown",
  } = {}) => ({
    ok,
    status,
    text: () => Promise.resolve(text),
    headers: {
      get: (name) =>
        name?.toLowerCase() === "content-type" ? contentType : undefined,
    },
  })

  beforeEach(() => {
    global.fetch = jest.fn(() => Promise.resolve(createFetchResponse()))
  })

  afterEach(() => {
    jest.resetAllMocks()
  })

  it("uses configured markdown URL for current language", async () => {
    const i18n = await createI18n("en")
    render(
      <I18nextProvider i18n={i18n}>
        <CustomPage markdownUrl={{en: "/about.en.md", de: "/about.de.md"}} />
      </I18nextProvider>
    )
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1))
    expect(global.fetch.mock.calls[0][0]).toBe("/about.en.md")
    await waitFor(() => expect(screen.getByText(/markdown/)).toBeInTheDocument())
  })

  it("shows loading indicator while markdown is loading", async () => {
    const i18n = await createI18n("en")
    let resolveFetch
    global.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        })
    )
    render(
      <I18nextProvider i18n={i18n}>
        <CustomPage markdownUrl={{en: "/about.en.md"}} />
      </I18nextProvider>
    )
    expect(screen.getByText(/Loading/)).toBeInTheDocument()

    resolveFetch(createFetchResponse({text: "# loaded"}))

    await waitFor(() => expect(screen.getByText(/loaded/)).toBeInTheDocument())
  })

  it("falls back to fallback language URL", async () => {
    const i18n = await createI18n("fr")
    render(
      <I18nextProvider i18n={i18n}>
        <CustomPage markdownUrl={{en: "/about.en.md", de: "/about.de.md"}} />
      </I18nextProvider>
    )
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1))
    expect(global.fetch.mock.calls[0][0]).toBe("/about.en.md")
  })

  it("reloads custom page on language change", async () => {
    const i18n = await createI18n("en")
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        createFetchResponse({
          text: "# english",
        })
      )
      .mockResolvedValueOnce(
        createFetchResponse({
          text: "# deutsch",
        })
      )
    render(
      <I18nextProvider i18n={i18n}>
        <CustomPage markdownUrl={{en: "/about.en.md", de: "/about.de.md"}} />
      </I18nextProvider>
    )
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1))
    expect(global.fetch.mock.calls[0][0]).toBe("/about.en.md")

    global.fetch.mockClear()
    await act(async () => {
      await i18n.changeLanguage("de")
    })

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1))
    expect(global.fetch.mock.calls[0][0]).toBe("/about.de.md")
    await waitFor(() => expect(screen.getByText(/deutsch/)).toBeInTheDocument())
  })

  it("shows an error when resolved markdown URL returns html", async () => {
    const i18n = await createI18n("en", ["de"])
    global.fetch = jest.fn().mockResolvedValueOnce(
      createFetchResponse({
        contentType: "text/html",
        text: "<!DOCTYPE html><html><body>index</body></html>",
      })
    )

    render(
      <I18nextProvider i18n={i18n}>
        <CustomPage markdownUrl={{en: "/about.en.md", de: "/about.de.md"}} />
      </I18nextProvider>
    )

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1))
    expect(global.fetch.mock.calls[0][0]).toBe("/about.en.md")
    await waitFor(() =>
      expect(
        screen.getByText("No valid markdown response available.")
      ).toBeInTheDocument()
    )
    expect(screen.getByLabelText("error-message")).toBeInTheDocument()
  })

  it("does not fetch when markdownUrl is not language-specific", async () => {
    const i18n = await createI18n("en")
    render(
      <I18nextProvider i18n={i18n}>
        <CustomPage markdownUrl="/about.md" />
      </I18nextProvider>
    )
    await waitFor(() => expect(global.fetch).not.toHaveBeenCalled())
    expect(
      screen.getByText("No markdown URL configured for the current language.")
    ).toBeInTheDocument()
  })

  it("shows http error when request fails", async () => {
    const i18n = await createI18n("en")
    global.fetch = jest.fn(() =>
      Promise.resolve(createFetchResponse({ok: false, status: 404}))
    )
    render(
      <I18nextProvider i18n={i18n}>
        <CustomPage markdownUrl={{en: "/about.en.md"}} />
      </I18nextProvider>
    )
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(screen.getByLabelText("error-message")).toBeInTheDocument()
    )
    expect(screen.getByText("404")).toBeInTheDocument()
    expect(
      screen.getByText("The page you are looking for was not found.")
    ).toBeInTheDocument()
  })
})
