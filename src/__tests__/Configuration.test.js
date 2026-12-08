import React from "react"
import Configuration from "../Configuration"
import {I18nextProvider} from "react-i18next"
import i18n from "i18next"
import {initReactI18next} from "react-i18next"
import {getDefaultSearchConfiguration} from "./helpers/test-helpers"
import {SearchIndexFrontendConfigContext} from "../helpers/use-context"
import {act, render, screen} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
  getSearchkitClient,
  getSearchkitRouting,
} from "../config/SearchkitConfiguration"

i18n.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  // have a common namespace used around the full app
  ns: ["translation"],
  defaultNS: "translation",
  resources: {
    en: {},
  },
})

jest.mock("react-instantsearch", () => ({
  InstantSearch: ({children}) => <div data-testid="InstantSearch">{children}</div>,
}))
jest.mock("../config/SearchkitConfiguration", () => ({
  getSearchkitClient: jest.fn(() => ({})),
  getSearchkitRouting: jest.fn(() => ({})),
}))

const defaultConfig = {
  BACKEND_API: {
    BASE_URL: "https://your.sidre.instance.org",
    PATH_CONTACT: "/resources/api-internal/contact",
    PATH_LABEL: "/resources/api-internal/label",
    PATH_SEARCH: "/resources/api/search",
  },
  ELASTIC_SEARCH_INDEX_NAME: "test_data",
  ROUTES: {
    CONTACT: "/services/contact",
    DETAILS_BASE: "/",
    HOME_PAGE: "/home",
    SEARCH: "/",
  },
  GENERAL_CONFIGURATION: {},
}
window["runTimeConfig"] = defaultConfig

beforeEach(() => {
  jest.clearAllMocks()
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  })
  jest.spyOn(global, "fetch").mockImplementation(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      text: () => "",
    })
  )
})
afterEach(() => {
  global.fetch.mockRestore()
})

describe("Configuration ==> Test UI  ", () => {
  it("Configuration : should render without crashing", async () => {
    await i18n.changeLanguage("en")
    window["runTimeConfig"] = {
      GENERAL_CONFIGURATION: {search: getDefaultSearchConfiguration()},
    }
    render(
      <I18nextProvider i18n={i18n}>
        <SearchIndexFrontendConfigContext.Provider value={window["runTimeConfig"]}>
          <Configuration>
            <div>test</div>
          </Configuration>
        </SearchIndexFrontendConfigContext.Provider>
      </I18nextProvider>
    )
  })

  it("Configuration : should render without crashing for German translation", async () => {
    await i18n.changeLanguage("de")
    window["runTimeConfig"] = {
      GENERAL_CONFIGURATION: {search: getDefaultSearchConfiguration()},
    }
    render(
      <I18nextProvider i18n={i18n}>
        <SearchIndexFrontendConfigContext.Provider value={window["runTimeConfig"]}>
          <Configuration>
            <div>test</div>
          </Configuration>
        </SearchIndexFrontendConfigContext.Provider>
      </I18nextProvider>
    )
  })

  const ColorTest = () => {
    const frontendConfig = React.useContext(SearchIndexFrontendConfigContext)
    return (
      <>
        <div aria-label="primary" className="text-primary">
          {frontendConfig.isDarkMode ? "DARK" : "LIGHT"}
        </div>
        <button
          aria-label="toggle"
          onClick={() =>
            frontendConfig.onChangeColorMode(
              frontendConfig.isDarkMode ? "light" : "dark"
            )
          }
        />
        <button
          aria-label="fontsize"
          onClick={() => frontendConfig.onChangeFontSize(18)}
        />
      </>
    )
  }
  const SidebarWidthTest = () => {
    const frontendConfig = React.useContext(SearchIndexFrontendConfigContext)
    return (
      <>
        <div aria-label="sidebar-width">{frontendConfig.filterSidebarWidth}</div>
        <button
          aria-label="resize-sidebar"
          onClick={() => frontendConfig.onChangeFilterSidebarWidth(350)}
        />
      </>
    )
  }
  const ResponsiveFilterViewTest = () => {
    const frontendConfig = React.useContext(SearchIndexFrontendConfigContext)
    return (
      <>
        <div aria-label="viewport-size">
          {frontendConfig.isDesktopViewport ? "desktop" : "mobile"}
        </div>
        <div aria-label="filter-view-state">
          {frontendConfig.isFilterViewOpen ? "open" : "closed"}
        </div>
      </>
    )
  }
  const testColor = async (
    config,
    isDarkModePreferred,
    expectedMode,
    toggle = false
  ) => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: isDarkModePreferred,
        media: query,
        onchange: null,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    })
    window["runTimeConfig"] = {
      ...defaultConfig,
      GENERAL_CONFIGURATION: {search: getDefaultSearchConfiguration(), ...config},
    }
    render(
      <I18nextProvider i18n={i18n}>
        <SearchIndexFrontendConfigContext.Provider value={window["runTimeConfig"]}>
          <Configuration>
            <ColorTest />
          </Configuration>
        </SearchIndexFrontendConfigContext.Provider>
      </I18nextProvider>
    )
    if (toggle) {
      const toggleButton = screen.getByRole("button", {name: "toggle"})
      await userEvent.click(toggleButton)
    }
    const primaryColor = screen.getByLabelText("primary")
    expect(primaryColor).toBeInTheDocument()
    expect(primaryColor).toHaveTextContent(expectedMode)
  }

  const defaultColorConfig = {
    FEATURES: {
      DARK_MODE: true,
    },
  }
  it("Configuration : test custom color palettes light mode", async () => {
    await testColor(defaultColorConfig, false, "LIGHT")
  })
  it("Configuration : test custom color palettes dark mode", async () => {
    await testColor(defaultColorConfig, true, "DARK")
  })
  it("Configuration : test color mode from cookie", async () => {
    localStorage.setItem("td-color-theme", "dark")
    await testColor(defaultColorConfig, false, "DARK")
    act(() => localStorage.removeItem("td-color-theme"))
  })
  it("Configuration : test toggle from dark mode", async () => {
    await testColor(defaultColorConfig, true, "LIGHT", true)
  })
  it("Configuration : test toggle from light mode", async () => {
    await testColor(defaultColorConfig, false, "DARK", true)
  })
  it("Configuration : no dark mode, if feature deactivated", async () => {
    await testColor(
      {
        FEATURES: {
          DARK_MODE: false,
        },
      },
      true,
      "LIGHT"
    )
  })

  it("Configuration : should initialize sidebar width from storage", async () => {
    localStorage.setItem("td-filter-sidebar-width", "420")
    window["runTimeConfig"] = {
      ...defaultConfig,
      GENERAL_CONFIGURATION: {search: getDefaultSearchConfiguration()},
    }
    render(
      <I18nextProvider i18n={i18n}>
        <SearchIndexFrontendConfigContext.Provider value={window["runTimeConfig"]}>
          <Configuration>
            <SidebarWidthTest />
          </Configuration>
        </SearchIndexFrontendConfigContext.Provider>
      </I18nextProvider>
    )
    expect(screen.getByLabelText("sidebar-width")).toHaveTextContent("420")
    localStorage.removeItem("td-filter-sidebar-width")
  })

  it("Configuration : should persist resized sidebar width", async () => {
    window["runTimeConfig"] = {
      ...defaultConfig,
      GENERAL_CONFIGURATION: {search: getDefaultSearchConfiguration()},
    }
    render(
      <I18nextProvider i18n={i18n}>
        <SearchIndexFrontendConfigContext.Provider value={window["runTimeConfig"]}>
          <Configuration>
            <SidebarWidthTest />
          </Configuration>
        </SearchIndexFrontendConfigContext.Provider>
      </I18nextProvider>
    )
    await userEvent.click(screen.getByRole("button", {name: "resize-sidebar"}))
    expect(localStorage.getItem("td-filter-sidebar-width")).toBe("350")
    expect(screen.getByLabelText("sidebar-width")).toHaveTextContent("350")
    localStorage.removeItem("td-filter-sidebar-width")
  })

  it("Configuration : should not recreate search client while resizing sidebar", async () => {
    window["runTimeConfig"] = {
      ...defaultConfig,
      GENERAL_CONFIGURATION: {search: getDefaultSearchConfiguration()},
    }
    render(
      <I18nextProvider i18n={i18n}>
        <SearchIndexFrontendConfigContext.Provider value={window["runTimeConfig"]}>
          <Configuration>
            <SidebarWidthTest />
          </Configuration>
        </SearchIndexFrontendConfigContext.Provider>
      </I18nextProvider>
    )
    const searchClientCalls = getSearchkitClient.mock.calls.length
    const routingCalls = getSearchkitRouting.mock.calls.length
    await userEvent.click(screen.getByRole("button", {name: "resize-sidebar"}))
    expect(screen.getByLabelText("sidebar-width")).toHaveTextContent("350")
    expect(getSearchkitClient).toHaveBeenCalledTimes(searchClientCalls)
    expect(getSearchkitRouting).toHaveBeenCalledTimes(routingCalls)
    localStorage.removeItem("td-filter-sidebar-width")
  })

  it("Configuration : should keep filter state while viewport changes", async () => {
    const mediaQueryListeners = {}
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: jest.fn((eventName, callback) => {
          if (eventName === "change") {
            mediaQueryListeners[query] = callback
          }
        }),
        removeEventListener: jest.fn((eventName) => {
          if (eventName === "change") {
            delete mediaQueryListeners[query]
          }
        }),
        dispatchEvent: jest.fn(),
      })),
    })
    window["runTimeConfig"] = {
      ...defaultConfig,
      GENERAL_CONFIGURATION: {search: getDefaultSearchConfiguration()},
    }

    render(
      <I18nextProvider i18n={i18n}>
        <SearchIndexFrontendConfigContext.Provider value={window["runTimeConfig"]}>
          <Configuration>
            <ResponsiveFilterViewTest />
          </Configuration>
        </SearchIndexFrontendConfigContext.Provider>
      </I18nextProvider>
    )

    expect(screen.getByLabelText("viewport-size")).toHaveTextContent("desktop")
    expect(screen.getByLabelText("filter-view-state")).toHaveTextContent("open")

    act(() => mediaQueryListeners["(max-width: 768px)"]?.({matches: true}))
    expect(screen.getByLabelText("viewport-size")).toHaveTextContent("mobile")
    expect(screen.getByLabelText("filter-view-state")).toHaveTextContent("open")
  })

  it("Configuration : should render without crashing for undefined elasticsearch", async () => {
    window["runTimeConfig"].ELASTIC_SEARCH_INDEX_NAME = null
    await i18n.changeLanguage("en")
    render(
      <I18nextProvider i18n={i18n}>
        <SearchIndexFrontendConfigContext.Provider value={window["runTimeConfig"]}>
          <Configuration>
            <div>test</div>
          </Configuration>
        </SearchIndexFrontendConfigContext.Provider>
      </I18nextProvider>
    )
  })
})
