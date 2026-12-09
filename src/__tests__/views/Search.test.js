import React from "react"
import searchConfiguration from "../../config/SearchConfiguration"
import {SearchIndexFrontendConfigContext} from "../../helpers/use-context"
import Search from "../../views/Search"
import {fireEvent, render, screen, waitFor} from "@testing-library/react"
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

function renderSearch(configOverrides = {}, initialPath = "/") {
  const config = {
    ...defaultConfig,
    ...configOverrides,
    routes: {
      ...defaultConfig.routes,
      ...(configOverrides.routes || {}),
    },
  }
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <SearchIndexFrontendConfigContext.Provider value={config}>
        <Search />
      </SearchIndexFrontendConfigContext.Provider>
    </MemoryRouter>
  )
}

describe("Search ==> Test UI", () => {
  it("Search : should render without crashing", () => {
    renderSearch()
    expect(screen.queryByLabelText("results", {})).toBeInTheDocument()
  })

  it("Search : should render with hidden filter", () => {
    const {container} = renderSearch({isFilterViewOpen: false})
    expect(container.querySelector(".filter-sidebar")).toHaveClass("closed")
    expect(
      screen.queryByRole("button", {name: "resize filter sidebar"})
    ).not.toBeInTheDocument()
  })

  it("Search : should keep default-width class when hidden without custom width", () => {
    const {container} = renderSearch({
      isFilterViewOpen: false,
      filterSidebarWidth: null,
    })
    expect(container.querySelector(".filter-sidebar")).toHaveClass("closed")
    expect(container.querySelector(".filter-sidebar")).toHaveClass(
      "filter-sidebar-default-width"
    )
  })

  it("Search : should resize sidebar by pointer events on desktop", async () => {
    const onChangeFilterSidebarWidth = jest.fn()
    const {container} = renderSearch({onChangeFilterSidebarWidth})
    const sidebar = container.querySelector(".filter-sidebar")
    const resizeHandle = screen.getByRole("button", {name: "resize filter sidebar"})
    jest.spyOn(sidebar, "getBoundingClientRect").mockReturnValue({
      left: 100,
      width: 320,
    })

    fireEvent(
      resizeHandle,
      new MouseEvent("pointerdown", {bubbles: true, cancelable: true, button: 0})
    )
    await waitFor(() => expect(sidebar).toHaveClass("resizing"))
    fireEvent(
      window,
      new MouseEvent("pointermove", {bubbles: true, cancelable: true, clientX: 460})
    )
    expect(onChangeFilterSidebarWidth).toHaveBeenCalledWith(360)

    fireEvent(window, new MouseEvent("pointerup", {bubbles: true, cancelable: true}))
    await waitFor(() => expect(sidebar).not.toHaveClass("resizing"))

    fireEvent(
      window,
      new MouseEvent("pointermove", {bubbles: true, cancelable: true, clientX: 520})
    )
    expect(onChangeFilterSidebarWidth).toHaveBeenCalledTimes(1)
  })

  it("Search : should ignore non-primary pointer down on resize handle", () => {
    const onChangeFilterSidebarWidth = jest.fn()
    renderSearch({onChangeFilterSidebarWidth})

    fireEvent(
      screen.getByRole("button", {name: "resize filter sidebar"}),
      new MouseEvent("pointerdown", {bubbles: true, cancelable: true, button: 1})
    )
    fireEvent(
      window,
      new MouseEvent("pointermove", {bubbles: true, cancelable: true, clientX: 460})
    )
    expect(onChangeFilterSidebarWidth).not.toHaveBeenCalled()
  })

  it("Search : should render resize handle from matchMedia when desktop flag is undefined", () => {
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

    renderSearch({isDesktopViewport: undefined})
    expect(
      screen.getByRole("button", {name: "resize filter sidebar"})
    ).toBeInTheDocument()
  })

  it("Search : should allow keyboard resize on desktop using measured width", () => {
    const onChangeFilterSidebarWidth = jest.fn()
    const {container} = renderSearch({onChangeFilterSidebarWidth})
    const sidebar = container.querySelector(".filter-sidebar")
    jest.spyOn(sidebar, "getBoundingClientRect").mockReturnValue({
      left: 100,
      width: 400,
    })

    fireEvent.keyDown(screen.getByRole("button", {name: "resize filter sidebar"}), {
      key: "ArrowRight",
    })
    expect(onChangeFilterSidebarWidth).toHaveBeenCalledWith(416)
  })

  it("Search : should use configured sidebar width for keyboard resize when measured width is invalid", () => {
    const onChangeFilterSidebarWidth = jest.fn()
    const {container} = renderSearch({
      onChangeFilterSidebarWidth,
      filterSidebarWidth: 320,
    })
    const sidebar = container.querySelector(".filter-sidebar")
    jest.spyOn(sidebar, "getBoundingClientRect").mockReturnValue({
      left: 100,
      width: 0,
    })

    fireEvent.keyDown(screen.getByRole("button", {name: "resize filter sidebar"}), {
      key: "ArrowLeft",
    })
    expect(onChangeFilterSidebarWidth).toHaveBeenCalledWith(304)
  })

  it("Search : should ignore unsupported resize keys and missing resize callback", () => {
    const onChangeFilterSidebarWidth = jest.fn()
    const {unmount} = renderSearch({onChangeFilterSidebarWidth})
    fireEvent.keyDown(screen.getByRole("button", {name: "resize filter sidebar"}), {
      key: "Enter",
    })
    expect(onChangeFilterSidebarWidth).not.toHaveBeenCalled()

    unmount()
    renderSearch({onChangeFilterSidebarWidth: undefined})
    fireEvent.keyDown(screen.getByRole("button", {name: "resize filter sidebar"}), {
      key: "ArrowRight",
    })
    expect(onChangeFilterSidebarWidth).not.toHaveBeenCalled()
  })

  it("Search : should set sidebar style only for explicit width", () => {
    const {container: explicitWidthContainer} = renderSearch({
      filterSidebarWidth: 320,
    })
    expect(explicitWidthContainer.querySelector(".filter-sidebar")).toHaveStyle({
      width: "320px",
      flex: "0 0 320px",
    })

    const {container: defaultWidthContainer} = renderSearch({
      filterSidebarWidth: null,
    })
    expect(
      defaultWidthContainer.querySelector(".filter-sidebar-default-width")
    ).toBeInTheDocument()
    expect(defaultWidthContainer.querySelector(".filter-sidebar")).not.toHaveStyle({
      width: "320px",
    })
  })

  it("Search : should render JSON-LD script only on the search route", async () => {
    const {unmount} = renderSearch({}, "/")
    await waitFor(() =>
      expect(
        document.head.querySelector("script[type='application/ld+json']")
      ).toBeInTheDocument()
    )
    const searchJsonLd = document.head.querySelector(
      "script[type='application/ld+json']"
    )
    expect(searchJsonLd).toBeInTheDocument()
    expect(searchJsonLd.textContent).toContain('"@type": "SearchAction"')

    unmount()
    renderSearch({}, "/home")
    await waitFor(() =>
      expect(
        document.head.querySelector("script[type='application/ld+json']")
      ).not.toBeInTheDocument()
    )
  })

  it("Search : should not render resize handle on mobile", () => {
    renderSearch({isDesktopViewport: false})
    expect(
      screen.queryByRole("button", {name: "resize filter sidebar"})
    ).not.toBeInTheDocument()
  })

  it("Search : should use default-width class when no custom sidebar width is set", () => {
    const {container} = renderSearch({filterSidebarWidth: null})
    expect(
      container.querySelector(".filter-sidebar-default-width")
    ).toBeInTheDocument()
    expect(screen.queryByLabelText("results", {})).toBeInTheDocument()
  })
})
