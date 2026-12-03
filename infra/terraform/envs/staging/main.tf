terraform {
  required_version = ">= 1.9"
  required_providers { aws = { source = "hashicorp/aws", version = "~> 6.0" } }
  # Fill bucket and region, then: terraform init -backend-config=backend.hcl
  backend "s3" {}
}

provider "aws" {
  region = var.region
  default_tags { tags = { project = var.project, env = "staging", managed_by = "terraform" } }
}

variable "project" { type = string }
variable "region" {
  type    = string
  default = "eu-west-1"
}

locals {
  name     = "${var.project}-staging"
  services = ["identity", "notification", "gateway", "web"]
}

data "aws_availability_zones" "available" { state = "available" }

module "network" {
  source = "../../modules/network"
  name   = local.name
  cidr   = "10.20.0.0/16"
  azs    = slice(data.aws_availability_zones.available.names, 0, 3)
}

module "cluster" {
  source         = "../../modules/cluster"
  name           = local.name
  vpc_id         = module.network.vpc_id
  subnet_ids     = module.network.private_subnets
  node_count     = 2
  instance_types = ["t3.large"]
}

module "database" {
  source              = "../../modules/database"
  name                = local.name
  vpc_id              = module.network.vpc_id
  subnet_ids          = module.network.private_subnets
  allowed_cidr        = module.network.vpc_cidr
  instance_class      = "db.t4g.small"
  multi_az            = false
  deletion_protection = true
}

module "registry" {
  source       = "../../modules/registry"
  repositories = [for s in local.services : "${var.project}/${s}"]
}

output "cluster_name" { value = module.cluster.cluster_name }
output "db_endpoint" { value = module.database.endpoint }
output "registry" { value = module.registry.urls }
