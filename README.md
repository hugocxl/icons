# @hugocxl/icons

A family of **2,462 rounded icons** in three styles (Duotone, Solid and Stroke) for the web,
React, React Native and Swift. Previously part of hugocxl/stack.

[Website](https://hugocxl.github.io/icons/) · [Read the docs](docs/USAGE.md) · [Browse the catalog](docs/CATALOG.md) · [npm](https://www.npmjs.com/package/@hugocxl/icons)

## Install

```sh
npm install @hugocxl/icons
```

```js
import { SearchIcon } from '@hugocxl/icons/react';           // or /js, /react-native
import { SearchIcon as Stroke } from '@hugocxl/icons/react/stroke';
```

Swift Package Manager (Swift 6+, macOS 12+, iOS 15+, tvOS 15+, watchOS 8+):

```swift
.package(url: "https://github.com/hugocxl/icons.git", from: "1.0.0")
// target dependency: .product(name: "Icons", package: "icons")
```

```swift
import Icons
StrokeIcon.search.image
```

The npm package also ships an agent skill in `skills/icons/` with a catalog search script.

## Develop

```sh
pnpm install
python3 -m pip install -r scripts/icons/requirements.txt
pnpm test          # JS tests
pnpm run validate  # artwork, review hashes, generation drift, tests, types, packing
swift test         # Swift library (macOS)
```

## License

The original artwork is [MIT licensed](LICENSE). Some icons are adapted from open-source
collections and keep their own licenses, and brand marks belong to their owners.
[NOTICE](NOTICE) has the details.
