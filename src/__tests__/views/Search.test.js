import React from "react"
import searchConfiguration from "../../config/SearchConfiguration"
import {SearchIndexFrontendConfigContext} from "../../helpers/use-context"
import Search from "../../views/Search"
import {fireEvent, render, screen} from "@testing-library/react"
import {MemoryRouter} from "react-router"

jest.mock("../../components/ResultStats", () => () => <div className="stats" />)
jest.mock("../../components/Header", () => () => <div className="header" />)
jest.mock("../../components/SearchResultList", () => () => (
  <div className="result" />
))
jest.mock("../../components/Filters", () => () => <div className="filters" />)
jest.mock("../../components/SelectedFilters", () => () => (
  <div className="selected-filters" />
))

jest.mock("react-i18next", () => ({
  useTranslation: () => {
    return {
      t: (str) => str,
      i18n: {
        changeLanguage: () => new Promise(() => {}),
      },
    }
  },
}))

const defaultConfig = {
  routes: {
    CONTACT: "/services/contact",
    DETAILS_BASE: "/",
    HOME_PAGE: "/home",
    SEARCH: "/",
  },
  PUBLIC_URL: "https://some.url",
  FEATURES: {},
  searchConfiguration: searchConfiguration,
  filterSidebarWidth: 320,
  filterSidebarMinWidth: 280,
  onChangeFilterSidebarWidth: jest.fn(),
  isFilterViewOpen: true,
  isDesktopViewport: true,
}

describe("Search ==> Test UI", () => {
  it("Search : should render without crashing", async () => {
    render(
      <MemoryRouter>
        <SearchIndexFrontendConfigContext.Provider value={defaultConfig}>
          <Search />
        </SearchIndexFrontendConfigContext.Provider>
      </MemoryRouter>
    )
    expect(screen.queryByLabelText("results", {})).toBeInTheDocument()
  })

  it("Search : should render with hidden filter", () => {
    render(
      <MemoryRouter>
        <SearchIndexFrontendConfigContext.Provider value={defaultConfig}>
          <Search isFilterViewOpen={false} />
        </SearchIndexFrontendConfigContext.Provider>
      </MemoryRouter>
    )
    expect(screen.queryByLabelText("results", {})).toBeInTheDocument()
  })

  it("Search : should allow keyboard resize on desktop", async () => {
    const onChangeFilterSidebarWidth = jest.fn()
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: query === "(min-width: 768px)",
        media: query,
        onchange: null,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    })
    render(
      <MemoryRouter>
        <SearchIndexFrontendConfigContext.Provider
          value={{
            ...defaultConfig,
            onChangeFilterSidebarWidth: onChangeFilterSidebarWidth,
          }}
        >
          <Search />
        </SearchIndexFrontendConfigContext.Provider>
      </MemoryRouter>
    )
    fireEvent.keyDown(screen.getByRole("button", {name: "resize filter sidebar"}), {
      key: "ArrowRight",
    })
    expect(onChangeFilterSidebarWidth).toHaveBeenCalledWith(336)
  })

  it("Search : should not render resize handle on mobile", () => {
    render(
      <MemoryRouter>
        <SearchIndexFrontendConfigContext.Provider
          value={{...defaultConfig, isDesktopViewport: false}}
        >
          <Search />
        </SearchIndexFrontendConfigContext.Provider>
      </MemoryRouter>
    )
    expect(
      screen.queryByRole("button", {name: "resize filter sidebar"})
    ).not.toBeInTheDocument()
  })

  it("Search : should use default-width class when no custom sidebar width is set", () => {
    const {container} = render(
      <MemoryRouter>
        <SearchIndexFrontendConfigContext.Provider
          value={{...defaultConfig, filterSidebarWidth: null}}
        >
          <Search />
        </SearchIndexFrontendConfigContext.Provider>
      </MemoryRouter>
    )
    expect(container.querySelector(".filter-sidebar-default-width")).toBeInTheDocument()
  })
})
