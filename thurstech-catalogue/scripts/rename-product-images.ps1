# Run from the project root in PowerShell, after copying the original images into public\products\
# Renames the images to their SKU so the catalogue can find them.
# CHECK EACH MAPPING by opening the images: the two outdoor units and the two cabinets are the only guesses.
$dir = "public\products"
$map = @(
  @("indoor split.jpeg",                              "TT-HVAC-001.jpeg"),  # wall-mounted indoor split
  @("Gemini_Generated_Image_8xntfp8xnt.jpeg",         "TT-HVAC-002.jpeg"),  # outdoor condenser (single fan)
  @("Gemini_Generated_Image_n5nkmfn5nk.jpeg",         "TT-HVAC-003.jpeg"),  # thermostat
  @("Gemini_Generated_Image_n5nkmfn5nk (2).jpeg",     "TT-HVAC-004.jpeg"),  # furnace cabinet
  @("618b88cc-fa32-4165-a264-676e7368c93d.webp",      "TT-HVAC-005.webp"),  # heat pump unit
  @("c93ecf74-a213-4530-9eb8-b0c5ead807e2.webp",      "TT-HVAC-006.webp")   # air purifier / filtration unit
)
foreach ($pair in $map) {
  $src = Join-Path $dir $pair[0]
  if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination (Join-Path $dir $pair[1]) -Force; "OK   $($pair[0]) -> $($pair[1])" }
  else { "MISSING $($pair[0])" }
}
