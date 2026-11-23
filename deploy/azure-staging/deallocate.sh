#!/usr/bin/env bash
set -euo pipefail

rg=${KYU_AZURE_RESOURCE_GROUP:?Set KYU_AZURE_RESOURCE_GROUP}
vm=${KYU_AZURE_VM:?Set KYU_AZURE_VM}
subscription=${KYU_AZURE_SUBSCRIPTION:?Set KYU_AZURE_SUBSCRIPTION}
command -v az >/dev/null
az vm deallocate --subscription "$subscription" --resource-group "$rg" --name "$vm" --only-show-errors
status=$(az vm get-instance-view --subscription "$subscription" --resource-group "$rg" --name "$vm" \
  --query "instanceView.statuses[?starts_with(code, 'PowerState/')].code | [0]" --output tsv --only-show-errors)
test "$status" = PowerState/deallocated
printf '%s is deallocated. Storage and public IP charges can continue.\n' "$vm"
